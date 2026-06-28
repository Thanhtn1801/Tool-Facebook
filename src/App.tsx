import React, { useState, useEffect } from "react";
import { FacebookPage, ScheduledPost, ExecutionLog } from "./types";
import PageConfigurator from "./components/PageConfigurator";
import PostComposer from "./components/PostComposer";
import PostQueue from "./components/PostQueue";
import ExecutionLogs from "./components/ExecutionLogs";
import { 
  Facebook, 
  Clock, 
  RefreshCw, 
  Layers, 
  CheckCircle, 
  AlertTriangle, 
  CalendarRange, 
  Plus, 
  History, 
  Settings, 
  HelpCircle,
  TrendingUp,
  LayoutGrid
} from "lucide-react";

export default function App() {
  const [pages, setPages] = useState<FacebookPage[]>([]);
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);

  const [activeTab, setActiveTab] = useState<'composer' | 'pages' | 'logs'>('composer');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch initial data
  const fetchData = async () => {
    setIsRefreshing(true);
    try {
      const [resPages, resPosts, resLogs] = await Promise.all([
        fetch("/api/pages"),
        fetch("/api/posts"),
        fetch("/api/logs")
      ]);
      
      if (resPages.ok) setPages(await resPages.json());
      if (resPosts.ok) setPosts(await resPosts.json());
      if (resLogs.ok) setLogs(await resLogs.json());
    } catch (error) {
      console.error("Lỗi khi tải dữ liệu từ server:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Set up polling to update status in real-time (every 5 seconds)
    const interval = setInterval(async () => {
      try {
        const [resPosts, resLogs] = await Promise.all([
          fetch("/api/posts"),
          fetch("/api/logs")
        ]);
        if (resPosts.ok) setPosts(await resPosts.json());
        if (resLogs.ok) setLogs(await resLogs.json());
      } catch (error) {
        console.error("Lỗi khi tự động cập nhật dữ liệu:", error);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleAddPage = async (page: { id: string; name: string; accessToken: string }) => {
    try {
      const res = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(page),
      });
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error("Lỗi khi thêm Fanpage:", error);
    }
  };

  const handleUpdatePage = async (id: string, page: { id: string; name: string; accessToken: string }) => {
    try {
      const res = await fetch(`/api/pages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(page),
      });
      if (res.ok) {
        fetchData();
        return true;
      }
      return false;
    } catch (error) {
      console.error("Lỗi khi cập nhật Fanpage:", error);
      return false;
    }
  };

  const handleDeletePage = async (id: string) => {
    try {
      const res = await fetch(`/api/pages/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error("Lỗi khi xóa Fanpage:", error);
    }
  };

  const handleSchedulePost = async (formData: FormData): Promise<boolean> => {
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        body: formData, // Sending multi-part form data
      });
      if (res.ok) {
        fetchData();
        return true;
      }
      return false;
    } catch (error) {
      console.error("Lỗi khi lên lịch bài đăng:", error);
      return false;
    }
  };

  const handleCancelPost = async (id: string) => {
    try {
      const res = await fetch(`/api/posts/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error("Lỗi khi hủy bài đăng:", error);
    }
  };

  const handleDeleteAllPosts = async () => {
    try {
      const res = await fetch("/api/posts", { method: "DELETE" });
      if (res.ok) {
        fetchData();
        return true;
      }
      return false;
    } catch (error) {
      console.error("Lỗi khi xóa toàn bộ bài đăng:", error);
      return false;
    }
  };

  const handleUpdatePost = async (id: string, updatedFields: FormData | {
    pageId?: string;
    caption?: string;
    scheduledTime?: string;
    commentText?: string;
    commentLink?: string;
    mediaUrl?: string;
    mediaType?: string;
  }) => {
    try {
      let body: any;
      let headers: Record<string, string> = {};

      if (updatedFields instanceof FormData) {
        body = updatedFields;
      } else {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(updatedFields);
      }

      const res = await fetch(`/api/posts/${id}`, {
        method: "PUT",
        headers,
        body,
      });
      if (res.ok) {
        fetchData();
        return true;
      }
      return false;
    } catch (error) {
      console.error("Lỗi khi cập nhật bài đăng:", error);
      return false;
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await fetch("/api/logs/clear", { method: "POST" });
      if (res.ok) {
        setLogs([]);
      }
    } catch (error) {
      console.error("Lỗi khi xóa nhật ký:", error);
    }
  };

  // Stats calculation
  const scheduledCount = posts.filter(p => p.status === 'scheduled').length;
  const completedCount = posts.filter(p => p.status === 'completed').length;
  const failedCount = posts.filter(p => p.status === 'failed').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col md:flex-row" id="app-root-container">
      {/* Elegant Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-250 flex flex-col shrink-0" id="aside-sidebar">
        <div className="p-6">
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-sm shadow-blue-200">
              <Facebook className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-800 tracking-tight leading-none">AutoFB Pro</h1>
              <span className="text-[10px] text-slate-400 font-medium">Bản phát hành v1.2</span>
            </div>
          </div>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('composer')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition duration-200 ${
                activeTab === 'composer'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-4 h-4" />
              Soạn thảo & Lên lịch
            </button>

            <button
              onClick={() => setActiveTab('pages')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition duration-200 ${
                activeTab === 'pages'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              Quản lý Pages ({pages.length})
            </button>

            <button
              onClick={() => setActiveTab('logs')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition duration-200 ${
                activeTab === 'logs'
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4" />
              Nhật ký tiến trình
            </button>
          </nav>
        </div>

        {/* Member Package Status Widget */}
        <div className="mt-auto p-6 hidden md:block">
          <div className="bg-slate-900 rounded-2xl p-4 text-white space-y-3 shadow-md border border-slate-950">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Gói tài khoản</p>
              <p className="font-semibold text-sm">Pro Premium Business</p>
            </div>
            <div className="space-y-1">
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-blue-500 h-full rounded-full" style={{ width: "85%" }}></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>Giới hạn ngày:</span>
                <span>850 / 1,000 posts</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-50">
        
        {/* Header section matching Clean Minimalism */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <h2 className="text-md sm:text-lg font-bold text-slate-800 tracking-tight">
              {activeTab === 'composer' && "Soạn thảo & Đăng bài tự động"}
              {activeTab === 'pages' && "Quản lý kết nối Facebook Pages"}
              {activeTab === 'logs' && "Nhật ký hoạt động chi tiết"}
            </h2>
            <span className="hidden sm:inline-block w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" title="System running"></span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-xs text-slate-500 font-medium hidden sm:block">
              Hôm nay: {new Date().toLocaleDateString("vi-VN", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
            <button
              onClick={fetchData}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? "Đang tải..." : "Đồng bộ"}
            </button>
          </div>
        </header>

        {/* Content Box */}
        <div className="flex-1 p-6 sm:p-8 space-y-6 overflow-y-auto">
          
          {/* Statistical Bento Overview */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="stats-overview">
            <div className="bg-white border border-slate-200/85 p-4 rounded-xl shadow-sm flex items-center gap-3.5">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Facebook className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Page liên kết</p>
                <h3 className="text-lg font-bold text-slate-800 mt-0.5">{pages.length}</h3>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 p-4 rounded-xl shadow-sm flex items-center gap-3.5">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Chờ đăng</p>
                <h3 className="text-lg font-bold text-slate-800 mt-0.5">{scheduledCount}</h3>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 p-4 rounded-xl shadow-sm flex items-center gap-3.5">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                <CheckCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Thành công</p>
                <h3 className="text-lg font-bold text-slate-800 mt-0.5">{completedCount}</h3>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 p-4 rounded-xl shadow-sm flex items-center gap-3.5">
              <div className="p-2.5 bg-rose-50 text-rose-600 rounded-lg">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Thất bại</p>
                <h3 className="text-lg font-bold text-slate-800 mt-0.5">{failedCount}</h3>
              </div>
            </div>
          </section>

          {/* Main workspace switching */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* View/Tab specific layouts */}
            {activeTab === 'composer' && (
              <>
                <div className="lg:col-span-5">
                  <PostComposer pages={pages} onSchedulePost={handleSchedulePost} />
                </div>
                <div className="lg:col-span-7">
                  <PostQueue 
                    posts={posts} 
                    pages={pages}
                    onCancelPost={handleCancelPost} 
                    onDeleteAllPosts={handleDeleteAllPosts}
                    onUpdatePost={handleUpdatePost} 
                  />
                </div>
              </>
            )}

            {activeTab === 'pages' && (
              <div className="lg:col-span-12 max-w-4xl">
                <PageConfigurator 
                  pages={pages} 
                  onAddPage={handleAddPage} 
                  onUpdatePage={handleUpdatePage}
                  onDeletePage={handleDeletePage} 
                />
              </div>
            )}

            {activeTab === 'logs' && (
              <div className="lg:col-span-12 max-w-4xl">
                <ExecutionLogs logs={logs} onClearLogs={handleClearLogs} />
              </div>
            )}

          </div>

        </div>
      </main>
    </div>
  );
}
