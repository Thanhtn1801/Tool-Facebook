import React, { useState } from "react";
import { FacebookPage } from "../types";
import { Plus, Trash2, Shield, Settings, AlertCircle, HelpCircle, Edit, X } from "lucide-react";

interface PageConfiguratorProps {
  pages: FacebookPage[];
  onAddPage: (page: { id: string; name: string; accessToken: string }) => void;
  onUpdatePage?: (id: string, page: { id: string; name: string; accessToken: string }) => Promise<boolean>;
  onDeletePage: (id: string) => void;
}

export default function PageConfigurator({ pages, onAddPage, onUpdatePage, onDeletePage }: PageConfiguratorProps) {
  const [pageId, setPageId] = useState("");
  const [pageName, setPageName] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [showHelp, setShowHelp] = useState(false);
  const [error, setError] = useState("");
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [deletingPage, setDeletingPage] = useState<FacebookPage | null>(null);

  const handleEditStart = (page: FacebookPage) => {
    setPageId(page.id);
    setPageName(page.name);
    setAccessToken(page.accessToken || "");
    setEditingPageId(page.id);
    setError("");
  };

  const handleCancelEdit = () => {
    setPageId("");
    setPageName("");
    setAccessToken("");
    setEditingPageId(null);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const finalId = pageId.trim();
    const finalToken = accessToken.trim();

    if (!finalToken) {
      setError("Vui lòng cung cấp Page Access Token để tiếp tục.");
      return;
    }

    if (!finalId || !pageName.trim()) {
      setError("Vui lòng nhập đầy đủ ID Trang và Tên Trang.");
      return;
    }

    if (editingPageId) {
      if (onUpdatePage) {
        const success = await onUpdatePage(editingPageId, {
          id: finalId,
          name: pageName.trim(),
          accessToken: finalToken,
        });
        if (!success) {
          setError("Không thể cập nhật Fanpage. Vui lòng kiểm tra lại thông tin.");
          return;
        }
      }
    } else {
      onAddPage({
        id: finalId,
        name: pageName.trim(),
        accessToken: finalToken,
      });
    }

    // Reset fields
    setPageId("");
    setPageName("");
    setAccessToken("");
    setEditingPageId(null);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6" id="page-configurator-card">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800 text-lg">Cấu hình Facebook Pages</h2>
            <p className="text-xs text-slate-500">Quản lý các trang Facebook mà bạn muốn đăng bài tự động</p>
          </div>
        </div>
        <button
          onClick={() => setShowHelp(!showHelp)}
          className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full font-medium transition"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          {showHelp ? "Đóng hướng dẫn" : "Hướng dẫn lấy Token"}
        </button>
      </div>

      {showHelp && (
        <div className="bg-blue-50/50 rounded-xl p-5 border border-blue-100 text-sm text-slate-700 space-y-3 animate-fade-in" id="token-guide">
          <h3 className="font-semibold text-blue-800 flex items-center gap-2">
            <Shield className="w-4 h-4" /> Hướng dẫn lấy Page ID & Access Token
          </h3>
          <ol className="list-decimal pl-5 space-y-2 text-slate-600 text-xs">
            <li>
              <strong>Lấy Page ID:</strong> Truy cập Trang Facebook của bạn → phần <strong>Giới thiệu (About)</strong> → cuộn xuống dưới cùng để copy <strong>ID Trang</strong>.
            </li>
            <li>
              <strong>Lấy Access Token (Token trang):</strong>
              <ul className="list-disc pl-5 mt-1 space-y-2">
                <li>Truy cập <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Meta for Developers</a> và tạo một ứng dụng.</li>
                <li>Sử dụng công cụ <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">Graph API Explorer</a>.</li>
                <li className="text-rose-700 bg-rose-50/50 p-3 rounded border border-rose-100 my-1.5 space-y-2">
                  <p>🔴 <strong>CÁCH KHẮC PHỤC KHI KHÔNG THẤY TRANG (FANPAGE) TRONG DROPDOWN:</strong></p>
                  <p className="font-medium text-[11px]">Do ứng dụng của bạn chưa được cấp quyền truy cập vào danh sách Trang nên Facebook chưa hiển thị Trang trong danh sách thả xuống.</p>
                  <ol className="list-decimal pl-4 text-[11px] space-y-1 text-slate-700">
                    <li>Đảm bảo các quyền sau đã được chọn trong mục <strong>Quyền (Permissions)</strong> ở góc dưới bên phải: <code className="bg-white/80 border px-1 py-0.5 rounded text-red-600 font-mono text-[9px]">pages_manage_posts</code>, <code className="bg-white/80 border px-1 py-0.5 rounded text-red-600 font-mono text-[9px]">pages_read_engagement</code>, and <code className="bg-white/80 border px-1 py-0.5 rounded text-red-600 font-mono text-[9px]">pages_show_list</code>.</li>
                    <li>Bấm nút xanh lá/xanh lam <strong>Generate Access Token</strong> ngay bên dưới ô nhập Token.</li>
                    <li>Một cửa sổ popup của Facebook sẽ hiện ra yêu cầu bạn đăng nhập và xác nhận. Bạn <strong>BẮT BUỘC</strong> phải bấm tiếp tục, sau đó <strong>TÍCH CHỌN đúng Fanpage</strong> của bạn mà bạn muốn cấp quyền cho ứng dụng này, rồi bấm <strong>Xong (Done) / Tiếp tục</strong>.</li>
                    <li>Sau khi popup đóng lại, hãy bấm vào ô <strong>"Người dùng hoặc Trang"</strong> (User or Page) vốn đang hiển thị "Mã người dùng" → Lúc này <strong>Trang (Fanpage) của bạn sẽ xuất hiện</strong>! Hãy bấm chọn Trang đó.</li>
                    <li>Lúc này, mã Token ở ô trên cùng sẽ tự động đổi sang <strong>Page Access Token</strong> thực sự. Bạn bấm nút <strong>Copy Token</strong> (biểu tượng copy) dán vào ô bên dưới của phần mềm này là hoàn tất!</li>
                  </ol>
                </li>
              </ul>
            </li>

          </ol>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 text-rose-600 p-3 rounded-lg flex items-center gap-2 text-xs border border-rose-100">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Tên Fanpage</label>
            <input
              type="text"
              placeholder="Ví dụ: Hội yêu thú cưng"
              value={pageName}
              onChange={(e) => setPageName(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Facebook Page ID</label>
            <input
              type="text"
              placeholder="Ví dụ: 10483920194829"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Page Access Token (Mã truy cập trang)</label>
          <input
            type="password"
            placeholder="Nhập Page Access Token để kết nối"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-mono"
            required
          />
        </div>

        <div className="flex gap-3">
          {editingPageId ? (
            <>
              <button
                type="button"
                onClick={handleCancelEdit}
                className="w-1/3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                <X className="w-4 h-4" />
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="w-2/3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition shadow-sm hover:shadow"
              >
                <Edit className="w-4 h-4" />
                Lưu cấu hình
              </button>
            </>
          ) : (
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm py-2.5 rounded-xl flex items-center justify-center gap-2 transition shadow-sm hover:shadow"
            >
              <Plus className="w-4 h-4" />
              Thêm cấu hình Fanpage
            </button>
          )}
        </div>
      </form>

      {/* List of configured pages */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Danh sách Fanpage đang hoạt động ({pages.length})</h3>
        {pages.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <p className="text-xs text-slate-400">Chưa có Fanpage nào được thêm. Hãy cấu hình ở form trên.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {pages.map((page) => {
              const isCurrentlyEditing = editingPageId === page.id;
              return (
                <div 
                  key={page.id} 
                  className={`flex items-center justify-between p-4 transition ${
                    isCurrentlyEditing ? 'bg-indigo-50/40 border-l-4 border-indigo-500' : 'bg-slate-50/30 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-slate-800 text-sm">{page.name}</p>
                      <span className="text-[10px] font-medium bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-100">Live (Đang hoạt động)</span>
                      {isCurrentlyEditing && (
                        <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200 animate-pulse">Đang chỉnh sửa</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
                      <span>ID: {page.id}</span>
                      <span>•</span>
                      <span>Token: {page.accessToken ? "••••••••" + page.accessToken.slice(-6) : "Không có Token"}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleEditStart(page)}
                      disabled={isCurrentlyEditing}
                      className={`p-1.5 rounded-lg transition ${
                        isCurrentlyEditing 
                          ? 'text-indigo-400 bg-indigo-50 cursor-not-allowed' 
                          : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'
                      }`}
                      title="Sửa Fanpage"
                    >
                      <Edit className="w-4.5 h-4.5" />
                    </button>
                    <button
                      onClick={() => setDeletingPage(page)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                      title="Xóa Fanpage"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingPage && (
        <div 
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setDeletingPage(null)}
        >
          <div 
            className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 max-w-sm w-full space-y-4 text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-800 text-sm">Xác nhận xóa Fanpage?</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Bạn có chắc chắn muốn xóa cấu hình Fanpage <strong>{deletingPage.name}</strong> không?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingPage(null)}
                className="flex-1 py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePage(deletingPage.id);
                  setDeletingPage(null);
                }}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition shadow-sm font-semibold"
              >
                Đồng ý xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
