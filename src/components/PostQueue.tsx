import React, { useEffect, useState } from "react";
import { FacebookPage, ScheduledPost } from "../types";
import { ListTodo, CheckCircle2, XCircle, Clock, Trash2, ExternalLink, Image, Video, FileText, ArrowRight, X, Play, Edit, Link, Upload, Search, Filter } from "lucide-react";

interface PostQueueProps {
  posts: ScheduledPost[];
  pages?: FacebookPage[];
  onCancelPost: (id: string) => void;
  onDeleteAllPosts?: () => Promise<boolean>;
  onUpdatePost?: (id: string, updatedFields: FormData | {
    pageId?: string;
    caption?: string;
    scheduledTime?: string;
    commentText?: string;
    commentLink?: string;
    mediaUrl?: string;
    mediaType?: string;
  }) => Promise<boolean>;
}

export default function PostQueue({ posts, pages = [], onCancelPost, onDeleteAllPosts, onUpdatePost }: PostQueueProps) {
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'completed' | 'failed'>('all');
  const [now, setNow] = useState(new Date());
  const [previewVideo, setPreviewVideo] = useState<{ url: string; caption?: string } | null>(null);
  const [postToDelete, setPostToDelete] = useState<ScheduledPost | null>(null);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);

  const [searchPageName, setSearchPageName] = useState("");
  const [searchPostHour, setSearchPostHour] = useState(""); // empty means all, otherwise "00" to "23"

  const [editingPost, setEditingPost] = useState<ScheduledPost | null>(null);
  const [editPageId, setEditPageId] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editScheduledDate, setEditScheduledDate] = useState("");
  const [editScheduledHour, setEditScheduledHour] = useState("12");
  const [editScheduledMinute, setEditScheduledMinute] = useState("00");
  const [editCommentText, setEditCommentText] = useState("");
  const [editCommentLink, setEditCommentLink] = useState("");
  const [editMediaUrl, setEditMediaUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [editMediaFile, setEditMediaFile] = useState<File | null>(null);
  const [editMediaType, setEditMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [editMediaPreviewUrl, setEditMediaPreviewUrl] = useState("");
  const [editIsDragging, setEditIsDragging] = useState(false);
  const editFileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editMediaFile) {
      setEditMediaPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(editMediaFile);
    setEditMediaPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [editMediaFile]);

  useEffect(() => {
    if (!editingPost) return;

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/") || items[i].type.startsWith("video/")) {
          const file = items[i].getAsFile();
          if (file) {
            const isImg = file.type.startsWith("image/");
            setEditMediaFile(file);
            setEditMediaUrl("");
            setEditMediaType(isImg ? "image" : "video");
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [editingPost]);

  const handleOpenEdit = (post: ScheduledPost) => {
    setEditingPost(post);
    setEditPageId(post.pageId);
    setEditCaption(post.caption || "");
    setEditCommentText(post.commentText || "");
    setEditCommentLink(post.commentLink || "");
    setEditMediaUrl(post.mediaUrl || "");
    setEditMediaType(post.mediaType || "none");
    setEditMediaFile(null);
    setErrorMsg("");

    const postDate = new Date(post.scheduledTime);
    const yyyy = postDate.getFullYear();
    const mm = String(postDate.getMonth() + 1).padStart(2, '0');
    const dd = String(postDate.getDate()).padStart(2, '0');
    setEditScheduledDate(`${yyyy}-${mm}-${dd}`);

    const hh = String(postDate.getHours()).padStart(2, '0');
    const m = String(postDate.getMinutes()).padStart(2, '0');
    setEditScheduledHour(hh);
    setEditScheduledMinute(m);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || !onUpdatePost) return;

    setIsSaving(true);
    setErrorMsg("");

    const combinedDate = new Date(`${editScheduledDate}T${editScheduledHour}:${editScheduledMinute}:00`);
    if (isNaN(combinedDate.getTime())) {
      setErrorMsg("Thời gian đăng bài không hợp lệ.");
      setIsSaving(false);
      return;
    }

    const formData = new FormData();
    formData.append("pageId", editPageId);
    formData.append("caption", editCaption);
    formData.append("scheduledTime", combinedDate.toISOString());
    formData.append("commentText", editCommentText);
    formData.append("commentLink", editCommentLink);
    formData.append("mediaType", editMediaType);

    if (editMediaType !== "none") {
      if (editMediaFile) {
        formData.append("mediaFile", editMediaFile);
      } else if (editMediaUrl.trim()) {
        formData.append("mediaUrl", editMediaUrl.trim());
      }
    }

    const success = await onUpdatePost(editingPost.id, formData);

    setIsSaving(false);
    if (success) {
      setEditingPost(null);
    } else {
      setErrorMsg("Không thể cập nhật bài đăng. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại.");
    }
  };

  // Update a timer every second to show real-time countdown to post schedule
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredPosts = posts.filter((post) => {
    // 1. Filter by status
    if (filter !== "all" && post.status !== filter) return false;

    // 2. Filter by Page Name or Page ID
    if (searchPageName.trim() !== "") {
      const q = searchPageName.toLowerCase();
      const pageNameMatch = post.pageName.toLowerCase().includes(q) || post.pageId.toLowerCase().includes(q);
      if (!pageNameMatch) return false;
    }

    // 3. Filter by post hour range (2 hours per block)
    if (searchPostHour !== "") {
      const [startHour, endHour] = searchPostHour.split("-").map(Number);
      const date = new Date(post.scheduledTime);
      const hour = date.getHours();
      if (hour < startHour || hour > endHour) return false;
    }

    return true;
  });

  const getCountdownText = (targetTimeStr: string) => {
    const target = new Date(targetTimeStr);
    const diffMs = target.getTime() - now.getTime();
    if (diffMs <= 0) return "Đang đăng...";

    const diffSecs = Math.floor(diffMs / 1000);
    const mins = Math.floor(diffSecs / 60);
    const secs = diffSecs % 60;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;

    if (hours > 0) {
      return `Còn lại ${hours} giờ ${remainingMins} phút`;
    }
    if (mins > 0) {
      return `Còn lại ${mins} phút ${secs} giây`;
    }
    return `Còn lại ${secs} giây`;
  };

  const getStatusBadge = (status: ScheduledPost['status']) => {
    switch (status) {
      case "scheduled":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full">
            <Clock className="w-3 h-3" /> Chờ đăng
          </span>
        );
      case "posting":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded-full animate-pulse">
            <span className="w-1.5 h-1.5 bg-amber-600 rounded-full animate-ping"></span> Đang đăng...
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Thành công
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-100 px-2 py-0.5 rounded-full">
            <XCircle className="w-3 h-3 text-rose-500" /> Thất bại
          </span>
        );
    }
  };

  const formatTime = (timeStr: string) => {
    return new Date(timeStr).toLocaleString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour12: false
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6" id="post-queue-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-semibold text-slate-800 text-lg flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-indigo-600" />
            Danh sách lịch trình đăng bài ({posts.length})
          </h2>
          <p className="text-xs text-slate-500 mt-1">Giám sát các hàng chờ đăng bài và xem lại lịch sử thành công</p>
        </div>

        {/* Filters */}
        <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600 overflow-x-auto max-w-full scrollbar-none whitespace-nowrap self-stretch sm:self-center">
          {(['all', 'scheduled', 'completed', 'failed'] as const).map((tab) => {
            const labels = { all: 'Tất cả', scheduled: 'Chờ đăng', completed: 'Thành công', failed: 'Thất bại' };
            return (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-lg transition ${
                  filter === tab ? 'bg-white text-slate-900 shadow-sm font-bold' : 'hover:text-slate-900'
                }`}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Bulk Delete Control Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/50">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên Page..."
            value={searchPageName}
            onChange={(e) => setSearchPageName(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 sm:py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-medium text-slate-700"
          />
          {searchPageName && (
            <button
              onClick={() => setSearchPageName("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="md:col-span-3 relative">
          <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={searchPostHour}
            onChange={(e) => setSearchPostHour(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-8 py-2.5 sm:py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition font-medium text-slate-700 appearance-none cursor-pointer bg-white"
          >
            <option value="">Tất cả giờ đăng</option>
            {Array.from({ length: 12 }).map((_, i) => {
              const start = i * 2;
              const end = start + 1;
              const startStr = String(start).padStart(2, "0");
              const endStr = String(end).padStart(2, "0");
              const val = `${startStr}-${endStr}`;
              return (
                <option key={val} value={val}>
                  Khung giờ: {startStr}:00 - {endStr}:59
                </option>
              );
            })}
          </select>
        </div>

        <div className="md:col-span-3 flex justify-end">
          {onDeleteAllPosts && posts.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowDeleteAllConfirm(true)}
              className="w-full px-4 py-2.5 sm:py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 font-semibold rounded-xl text-xs transition duration-200 flex items-center justify-center gap-2 border border-rose-100"
            >
              <Trash2 className="w-4 h-4" />
              Xóa toàn bộ ({posts.length})
            </button>
          ) : (
            <div className="w-full flex items-center justify-center py-2.5 sm:py-2 px-4 text-[10px] font-semibold text-slate-400 bg-slate-100/50 rounded-xl border border-dashed border-slate-200">
              Không có bài đăng
            </div>
          )}
        </div>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-500">Chưa tìm thấy lịch trình đăng bài nào</p>
          <p className="text-xs text-slate-400 mt-1">Sử dụng form soạn thảo để bắt đầu lên lịch bài đăng của bạn.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const hasMedia = post.mediaType !== "none";
            const isLocal = !!post.mediaLocalPath;
            const previewSource = isLocal ? post.mediaLocalPath : post.mediaUrl;

            return (
              <div
                key={post.id}
                className={`border rounded-2xl p-4 sm:p-5 transition flex flex-col md:flex-row gap-4 sm:gap-5 items-start ${
                  post.status === "failed"
                    ? "border-rose-100 bg-rose-50/10 hover:bg-rose-50/20"
                    : post.status === "completed"
                    ? "border-emerald-100 bg-emerald-50/10 hover:bg-emerald-50/20"
                    : "border-slate-100 hover:border-slate-200 hover:shadow-sm"
                }`}
              >
                {/* Media Preview or Icon */}
                {hasMedia && previewSource ? (
                  <div
                    onClick={() => {
                      if (post.mediaType === "video") {
                        setPreviewVideo({ url: previewSource, caption: post.caption });
                      }
                    }}
                    className={`w-full md:w-36 h-40 md:h-24 rounded-xl overflow-hidden bg-slate-100 relative group shrink-0 border border-slate-100 ${
                      post.mediaType === "video" ? "cursor-pointer" : ""
                    }`}
                  >
                    {post.mediaType === "image" ? (
                      <img
                        src={previewSource}
                        alt="Media Preview"
                        className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-purple-50 hover:bg-purple-100 text-purple-600 gap-1 transition-colors duration-300">
                        <Play className="w-8 h-8 text-purple-600 bg-white rounded-full p-2 shadow-sm group-hover:scale-110 transition duration-200" />
                        <span className="text-[10px] font-bold tracking-wide uppercase">Xem Video</span>
                      </div>
                    )}
                    <span className="absolute bottom-1.5 left-1.5 bg-slate-900/80 backdrop-blur-sm text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md flex items-center gap-1 uppercase">
                      {post.mediaType === "image" ? <Image className="w-2.5 h-2.5" /> : <Video className="w-2.5 h-2.5" />}
                      {post.mediaType}
                    </span>
                  </div>
                ) : (
                  <div className="w-full md:w-36 h-16 md:h-24 rounded-xl bg-slate-50 flex flex-col items-center justify-center text-slate-400 gap-1.5 border border-slate-100 shrink-0">
                    <FileText className="w-6 h-6 text-slate-300" />
                    <span className="text-[10px] font-bold tracking-wide uppercase">Text Only</span>
                  </div>
                )}

                {/* Content Details */}
                <div className="flex-1 space-y-2.5 min-w-0 w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    {getStatusBadge(post.status)}
                    <span className="text-xs font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg">
                      Page: {post.pageName}
                    </span>
                    <span className="text-xs text-slate-400">
                      Lên lịch: {formatTime(post.scheduledTime)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-slate-800 text-sm font-medium line-clamp-2" title={post.caption}>
                      {post.caption || <span className="text-slate-400 italic">Không có chú thích bài đăng</span>}
                    </p>
                    
                    {(post.commentText || post.commentLink) && (
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 text-xs text-slate-600 flex items-start gap-2 max-w-xl">
                        <span className="text-[10px] font-bold uppercase bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded shrink-0">Bình luận</span>
                        <div className="truncate flex-1">
                          <p className="truncate font-medium">{post.commentText || "Chỉ gắn Link"}</p>
                          {post.commentLink && (
                            <a href={post.commentLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5 mt-0.5 text-[10px]">
                              {post.commentLink} <ExternalLink className="w-2.5 h-2.5 inline" />
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Future countdown and results link */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-slate-100/60 mt-2.5 w-full">
                    {post.status === "scheduled" ? (
                      <p className="text-xs text-indigo-600 font-semibold flex items-center gap-1.5 animate-pulse">
                        <Clock className="w-3.5 h-3.5" />
                        {getCountdownText(post.scheduledTime)}
                      </p>
                    ) : post.status === "completed" && post.facebookPostId ? (
                      <div className="flex flex-wrap gap-2.5">
                        <a
                          href={`https://facebook.com/${post.facebookPostId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
                        >
                          Xem bài viết <ExternalLink className="w-3 h-3" />
                        </a>
                        {post.facebookCommentId && (
                          <span className="text-xs text-slate-300">|</span>
                        )}
                        {post.facebookCommentId && (
                          <a
                            href={`https://facebook.com/${post.facebookCommentId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition"
                          >
                            Xem bình luận <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ) : post.status === "failed" && post.error ? (
                      <div className="text-xs text-rose-600 font-medium space-y-1 max-w-lg">
                        <p className="line-clamp-2" title={post.error}>
                          <strong>Lỗi:</strong> {post.error}
                        </p>
                        {(post.error.toLowerCase().includes("access token") || post.error.toLowerCase().includes("oauth")) && (
                          <p className="text-[10px] text-slate-500 font-sans leading-relaxed bg-slate-50 p-2 rounded-lg border border-slate-100 mt-1">
                            💡 <strong>Gợi ý:</strong> Token bạn nhập không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại cấu hình Fanpage và nhập Page Access Token hợp lệ.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div />
                    )}

                    <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-end sm:justify-start">
                      {(post.status === "scheduled" || post.status === "failed") && (
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(post)}
                          className="flex-1 sm:flex-initial text-center justify-center text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                        >
                          <Edit className="w-3.5 h-3.5" /> Sửa thông tin
                        </button>
                      )}

                      {post.status === "scheduled" ? (
                        <button
                          type="button"
                          onClick={() => setPostToDelete(post)}
                          className="flex-1 sm:flex-initial text-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hủy lịch
                        </button>
                      ) : (
                        (post.status === "completed" || post.status === "failed") && (
                          <button
                            type="button"
                            onClick={() => setPostToDelete(post)}
                            className="flex-1 sm:flex-initial text-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 shrink-0"
                            title="Xóa khỏi danh sách lịch trình"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Xóa
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Preview Modal */}
      {previewVideo && (
        <div 
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() => setPreviewVideo(null)}
        >
          <div 
            className="bg-white rounded-2xl overflow-hidden shadow-2xl max-w-2xl w-full border border-slate-100 flex flex-col animate-in fade-in zoom-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                <Video className="w-4 h-4 text-purple-600 animate-pulse" />
                Trình xem Video bài đăng
              </h3>
              <button 
                onClick={() => setPreviewVideo(null)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Video Player Container */}
            <div className="bg-slate-950 aspect-video flex items-center justify-center relative">
              <video 
                src={previewVideo.url} 
                controls 
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>

            {/* Modal Footer/Info */}
            {previewVideo.caption && (
              <div className="p-4 bg-slate-50 border-t border-slate-100 text-xs text-slate-600 leading-relaxed max-h-24 overflow-y-auto">
                <span className="font-bold text-slate-700 block mb-1">Nội dung bài viết:</span>
                <p className="whitespace-pre-line">{previewVideo.caption}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Post Modal */}
      {editingPost && (
        <div 
          className="fixed inset-0 bg-slate-900/85 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditingPost(null)}
        >
          <form 
            onSubmit={handleSaveEdit}
            className="bg-white rounded-3xl shadow-2xl max-w-lg w-full border border-slate-100 flex flex-col animate-in fade-in zoom-in duration-200 overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Edit className="w-4 h-4 text-indigo-600" />
                Chỉnh sửa lịch trình đăng bài
              </h3>
              <button 
                type="button"
                onClick={() => setEditingPost(null)}
                className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-medium flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              {/* Page Selection */}
              {pages && pages.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase font-bold text-slate-400">Đăng lên Fanpage</label>
                  <select
                    value={editPageId}
                    onChange={(e) => setEditPageId(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-semibold bg-white text-slate-800"
                    required
                  >
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Caption */}
              <div className="space-y-1">
                <label className="block text-[10px] uppercase font-bold text-slate-400">Nội dung bài viết (Caption)</label>
                <textarea
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  placeholder="Nhập chú thích hoặc nội dung bài đăng..."
                  rows={4}
                  className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition bg-white text-slate-800 leading-relaxed resize-y font-medium"
                />
              </div>

              {/* Media Selection and Upload */}
              <div className="space-y-3">
                <label className="block text-[10px] uppercase font-bold text-slate-400">Định dạng đính kèm (Media)</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditMediaType("none");
                      setEditMediaFile(null);
                      setEditMediaUrl("");
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      editMediaType === "none"
                        ? "bg-slate-900 border-slate-950 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Không
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMediaType("image");
                      setEditMediaFile(null);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      editMediaType === "image"
                        ? "bg-blue-600 border-blue-700 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Image className="w-3.5 h-3.5" />
                    Ảnh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMediaType("video");
                      setEditMediaFile(null);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                      editMediaType === "video"
                        ? "bg-purple-600 border-purple-700 text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    Video
                  </button>
                </div>

                {editMediaType !== "none" && (
                  <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-4 animate-fade-in">
                    {/* Live Preview if there's a new file, or existing file, or URL */}
                    {(editMediaFile && editMediaPreviewUrl) || (editingPost.mediaLocalPath && !editMediaFile && editMediaType === editingPost.mediaType) ? (
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Image className="w-3.5 h-3.5 text-indigo-600" />
                            Xem trước tệp tin
                          </span>
                          {(editMediaFile || editingPost.mediaLocalPath) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditMediaFile(null);
                              }}
                              className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 px-2 py-1 rounded-lg transition"
                            >
                              Xóa tệp
                            </button>
                          )}
                        </div>

                        <div className="relative group max-w-xs mx-auto rounded-xl overflow-hidden border border-slate-100 bg-slate-50 flex items-center justify-center">
                          {editMediaType === "image" ? (
                            <img
                              src={editMediaFile ? editMediaPreviewUrl : editingPost.mediaLocalPath}
                              alt="Media Preview"
                              className="max-h-48 w-full object-contain rounded-xl"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <video
                              src={editMediaFile ? editMediaPreviewUrl : editingPost.mediaLocalPath}
                              className="max-h-48 w-full rounded-xl"
                              controls
                            />
                          )}
                        </div>
                      </div>
                    ) : null}

                    {/* Drag and Drop Upload container */}
                    <div 
                      onDragOver={(e) => { e.preventDefault(); setEditIsDragging(true); }}
                      onDragLeave={(e) => { e.preventDefault(); setEditIsDragging(false); }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setEditIsDragging(false);
                        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                          const file = e.dataTransfer.files[0];
                          const isImg = file.type.startsWith("image/");
                          const isVid = file.type.startsWith("video/");
                          if ((editMediaType === "image" && isImg) || (editMediaType === "video" && isVid)) {
                            setEditMediaFile(file);
                            setEditMediaUrl("");
                          } else {
                            setErrorMsg(`Vui lòng kéo thả đúng định dạng tệp ${editMediaType === 'image' ? 'hình ảnh' : 'video'}.`);
                          }
                        }
                      }}
                      className={`border-2 border-dashed rounded-xl p-4 text-center space-y-2 transition-all duration-200 cursor-pointer ${
                        editIsDragging 
                          ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]' 
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                      onClick={() => editFileInputRef.current?.click()}
                    >
                      <input
                        type="file"
                        ref={editFileInputRef}
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setEditMediaFile(e.target.files[0]);
                          }
                        }}
                        accept={editMediaType === 'image' ? "image/*" : "video/*"}
                        className="hidden"
                      />
                      <div className="flex flex-col items-center justify-center space-y-1">
                        <div className="p-2 bg-indigo-50 text-indigo-600 rounded-full">
                          <Upload className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-700">
                            {editMediaFile ? `Đã chọn: ${editMediaFile.name}` : `Kéo thả hoặc Nhấp để tải ${editMediaType === 'image' ? 'ảnh' : 'video'} mới`}
                          </p>
                          <p className="text-[9px] text-slate-400">
                            Hỗ trợ kéo thả hoặc nhấn <kbd className="px-1 py-0.5 bg-slate-100 border border-slate-200 rounded text-[8px] font-mono">Ctrl + V</kbd> để dán ảnh
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Or URL link */}
                    <div className="space-y-1">
                      <span className="block text-[9px] uppercase font-bold text-slate-400">Hoặc sử dụng Link liên kết</span>
                      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                        <Link className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Chưa có link liên kết công khai"
                          value={editMediaUrl}
                          onChange={(e) => {
                            setEditMediaUrl(e.target.value);
                            setEditMediaFile(null);
                          }}
                          className="bg-transparent border-none outline-none text-xs w-full placeholder-slate-400 focus:ring-0 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Scheduled date and time */}
              <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-xs">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Thời gian đăng bài
                </div>
                
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6 relative">
                    <span className="absolute left-3 top-1 text-[8px] uppercase font-bold text-slate-400">Ngày đăng</span>
                    <input
                      type="date"
                      value={editScheduledDate}
                      onChange={(e) => setEditScheduledDate(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-xl pl-3 pr-2 pt-4 pb-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-semibold bg-white text-slate-800"
                      required
                    />
                  </div>
                  <div className="col-span-3 relative">
                    <span className="absolute left-3 top-1 text-[8px] uppercase font-bold text-slate-400">Giờ</span>
                    <select
                      value={editScheduledHour}
                      onChange={(e) => setEditScheduledHour(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-xl pl-3 pr-1.5 pt-4 pb-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-bold bg-white text-slate-800 appearance-none cursor-pointer"
                      required
                    >
                      {Array.from({ length: 24 }).map((_, i) => {
                        const val = String(i).padStart(2, "0");
                        return (
                          <option key={val} value={val}>
                            {val} H
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div className="col-span-3 relative">
                    <span className="absolute left-3 top-1 text-[8px] uppercase font-bold text-slate-400">Phút</span>
                    <select
                      value={editScheduledMinute}
                      onChange={(e) => setEditScheduledMinute(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-xl pl-3 pr-1.5 pt-4 pb-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-bold bg-white text-slate-800 appearance-none cursor-pointer"
                      required
                    >
                      {Array.from({ length: 60 }).map((_, i) => {
                        const val = String(i).padStart(2, "0");
                        return (
                          <option key={val} value={val}>
                            {val} M
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Automated Comment Template */}
              <div className="border border-slate-200/80 rounded-2xl p-4 space-y-3 bg-blue-50/10">
                <span className="block text-[10px] uppercase font-bold text-slate-400">Bình luận đính kèm tự động</span>
                
                <div className="space-y-2">
                  <textarea
                    value={editCommentText}
                    onChange={(e) => setEditCommentText(e.target.value)}
                    placeholder="Bình luận tự động ghim dưới bài viết..."
                    rows={2}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition bg-white text-slate-800 font-medium"
                  />
                  
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                    <Link className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Đường dẫn đính kèm trong bình luận..."
                      value={editCommentLink}
                      onChange={(e) => setEditCommentLink(e.target.value)}
                      className="bg-transparent border-none outline-none text-xs w-full placeholder-slate-400 focus:ring-0 font-medium"
                    />
                  </div>
                </div>
              </div>

              {editingPost.status === "failed" && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] font-medium leading-relaxed">
                  💡 <strong>Gợi ý sửa lỗi:</strong> Khi bạn lưu thông tin, bài đăng thất bại này sẽ tự động chuyển về trạng thái <strong>Chờ đăng (Scheduled)</strong> để hệ thống chạy lại tiến trình đăng bài tự động!
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 py-2 bg-slate-200/80 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Lưu thay đổi
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Delete Post Confirmation Modal */}
      {postToDelete && (
        <div 
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setPostToDelete(null)}
        >
          <div 
            className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 max-w-sm w-full space-y-4 text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-800 text-sm">
                {postToDelete.status === "scheduled" ? "Hủy lịch đăng bài này?" : "Xác nhận xóa bài đăng?"}
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                {postToDelete.status === "scheduled" 
                  ? "Bạn có chắc chắn muốn hủy bỏ lịch trình đăng bài viết này không?" 
                  : "Bạn có chắc chắn muốn xóa bài viết này khỏi lịch sử không?"}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPostToDelete(null)}
                className="flex-1 py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelPost(postToDelete.id);
                  setPostToDelete(null);
                }}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition shadow-sm font-semibold"
              >
                {postToDelete.status === "scheduled" ? "Hủy lịch" : "Đồng ý xóa"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllConfirm && (
        <div 
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowDeleteAllConfirm(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 max-w-sm w-full space-y-4 text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center">
              <Trash2 className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-800 text-sm">Xóa toàn bộ lịch trình đăng bài?</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Hành động này sẽ xóa vĩnh viễn toàn bộ hàng chờ lịch trình và lịch sử bài viết. Bạn có chắc chắn muốn tiếp tục không?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteAllConfirm(false)}
                className="flex-1 py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (onDeleteAllPosts) {
                    await onDeleteAllPosts();
                  }
                  setShowDeleteAllConfirm(false);
                }}
                className="flex-1 py-2 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition shadow-sm font-semibold"
              >
                Đồng ý xóa sạch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
