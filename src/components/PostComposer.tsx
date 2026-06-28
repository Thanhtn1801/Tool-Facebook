import React, { useState, useRef, useEffect } from "react";
import { FacebookPage, ScheduledPost } from "../types";
import { Calendar, Image, Video, FileText, Send, Sparkles, AlertCircle, CheckCircle, Upload, Link } from "lucide-react";

interface PostComposerProps {
  pages: FacebookPage[];
  onSchedulePost: (formData: FormData) => Promise<boolean>;
}

export default function PostComposer({ pages, onSchedulePost }: PostComposerProps) {
  const [pageId, setPageId] = useState("");
  const [caption, setCaption] = useState("");
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [mediaUrl, setMediaUrl] = useState("");
  const [scheduledDate, setScheduledDate] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [scheduledHour, setScheduledHour] = useState("12");
  const [scheduledMinute, setScheduledMinute] = useState("00");
  const [commentText, setCommentText] = useState("");
  const [commentLink, setCommentLink] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaLocalPath, setMediaLocalPath] = useState("");
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");

  useEffect(() => {
    if (!mediaFile) {
      setMediaPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(mediaFile);
    setMediaPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [mediaFile]);

  // Gemini assistant states
  const [aiTab, setAiTab] = useState<'caption' | 'image'>('caption');
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiTone, setAiTone] = useState("friendly");
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = useState("");

  // AI Image generator states
  const [aiImagePrompt, setAiImagePrompt] = useState("");
  const [aiImageAspectRatio, setAiImageAspectRatio] = useState("1:1");
  const [isAiImageGenerating, setIsAiImageGenerating] = useState(false);
  const [aiImageSuccess, setAiImageSuccess] = useState<string | null>(null);
  const [aiImageError, setAiImageError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/") || items[i].type.startsWith("video/")) {
          const file = items[i].getAsFile();
          if (file) {
            const isImg = file.type.startsWith("image/");
            setMediaFile(file);
            setMediaLocalPath("");
            setMediaUrl("");
            setMediaType(isImg ? "image" : "video");
            setStatusMsg({ type: "success", text: `Đã tự động nhận diện và dán tệp từ clipboard: ${file.name || (isImg ? "image_copied.png" : "video_copied.mp4")}` });
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, []);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const isImg = file.type.startsWith("image/");
      const isVid = file.type.startsWith("video/");
      if (isImg || isVid) {
        setMediaFile(file);
        setMediaLocalPath("");
        setMediaUrl("");
        setMediaType(isImg ? "image" : "video");
        setStatusMsg({ type: "success", text: `Đã kéo thả tệp thành công: ${file.name}` });
      } else {
        setStatusMsg({ type: "error", text: "Chỉ hỗ trợ kéo thả tệp hình ảnh hoặc tệp video." });
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setMediaFile(e.target.files[0]);
      setMediaLocalPath("");
    }
  };

  const handleGenerateAiCaption = async () => {
    if (!aiPrompt.trim()) return;
    setIsAiGenerating(true);
    setAiSuccessMsg("");
    setStatusMsg(null);

    try {
      const response = await fetch("/api/generate-caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: aiPrompt, tone: aiTone }),
      });
      const data = await response.json();
      if (response.ok && data.caption) {
        setCaption(data.caption);
        if (data.comment) {
          setCommentText(data.comment);
        }
        setAiSuccessMsg("Đã tạo caption và bình luận bằng AI thành công! Bạn có thể chỉnh sửa lại bên dưới.");
      } else {
        setStatusMsg({ type: "error", text: data.error || "Không thể tạo bài viết tự động bằng AI." });
      }
    } catch (error) {
      setStatusMsg({ type: "error", text: "Lỗi kết nối đến máy chủ AI." });
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleGenerateAiImage = async () => {
    if (!aiImagePrompt.trim()) return;
    setIsAiImageGenerating(true);
    setAiImageSuccess(null);
    setAiImageError(null);
    setStatusMsg(null);

    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiImagePrompt, aspectRatio: aiImageAspectRatio }),
      });
      const data = await response.json();
      if (response.ok && data.imageUrl) {
        setAiImageSuccess(data.imageUrl);
      } else {
        setAiImageError(data.error || "Không thể tạo ảnh từ AI. Hãy thử lại với mô tả khác.");
      }
    } catch (error) {
      setAiImageError("Lỗi kết nối đến máy chủ AI khi tạo hình ảnh.");
    } finally {
      setIsAiImageGenerating(false);
    }
  };

  const handleApplyGeneratedImage = () => {
    if (aiImageSuccess) {
      setMediaType("image");
      setMediaLocalPath(aiImageSuccess);
      setMediaFile(null);
      setMediaUrl("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (!pageId) {
      setStatusMsg({ type: "error", text: "Vui lòng chọn Fanpage đăng bài." });
      return;
    }
    if (!scheduledDate) {
      setStatusMsg({ type: "error", text: "Vui lòng chọn ngày đăng bài." });
      return;
    }

    // Construct schedule time in 24h ISO/local format
    const scheduledTime = `${scheduledDate}T${scheduledHour}:${scheduledMinute}:00`;
    const scheduledDateObj = new Date(scheduledTime);
    
    if (scheduledDateObj <= new Date()) {
      setStatusMsg({ type: "error", text: "Thời gian đăng bài phải nằm trong tương lai." });
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("pageId", pageId);
    formData.append("caption", caption);
    formData.append("mediaType", mediaType);
    formData.append("scheduledTime", scheduledDateObj.toISOString());
    formData.append("commentText", commentText);
    formData.append("commentLink", commentLink);

    if (mediaType !== "none") {
      if (mediaFile) {
        formData.append("mediaFile", mediaFile);
      } else if (mediaLocalPath) {
        formData.append("mediaLocalPath", mediaLocalPath);
      } else if (mediaUrl.trim()) {
        formData.append("mediaUrl", mediaUrl.trim());
      } else {
        setLoading(false);
        setStatusMsg({ type: "error", text: `Vui lòng tải lên file hoặc nhập URL cho bài viết dạng ${mediaType === 'image' ? 'ảnh' : 'video'}.` });
        return;
      }
    }

    try {
      const success = await onSchedulePost(formData);
      if (success) {
        setStatusMsg({ type: "success", text: "Đã thiết lập lịch đăng bài và tự động bình luận thành công!" });
        // Reset form
        setCaption("");
        setMediaType("none");
        setMediaUrl("");
        setMediaFile(null);
        setMediaLocalPath("");
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        setScheduledDate(`${yyyy}-${mm}-${dd}`);
        setScheduledHour("12");
        setScheduledMinute("00");
        setCommentText("");
        setCommentLink("");
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else {
        setStatusMsg({ type: "error", text: "Đăng ký lịch đăng bài thất bại. Vui lòng kiểm tra lại cấu hình." });
      }
    } catch (err: any) {
      setStatusMsg({ type: "error", text: err.message || "Lỗi hệ thống khi đăng ký lịch đăng." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6" id="post-composer-card">
      <div className="border-b border-slate-100 pb-4">
        <h2 className="font-semibold text-slate-800 text-lg flex items-center gap-2">
          <Calendar className="w-5 h-5 text-blue-600" />
          Lên lịch bài đăng & bình luận mới
        </h2>
        <p className="text-xs text-slate-500 mt-1">Soạn thảo bài viết, đính kèm ảnh/video và tự động bình luận theo lịch trình</p>
      </div>

      {statusMsg && (
        <div className={`p-4 rounded-xl flex items-start gap-3 border ${
          statusMsg.type === 'success' 
            ? 'bg-emerald-50 text-emerald-800 border-emerald-100' 
            : 'bg-rose-50 text-rose-800 border-rose-100'
        }`}>
          {statusMsg.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="text-sm font-medium">{statusMsg.text}</div>
        </div>
      )}

      {/* AI Post Assistant */}
      <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-3" id="ai-assistant">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-700 font-semibold text-sm">
            <Sparkles className="w-4.5 h-4.5" />
            Trợ lý nội dung & hình ảnh AI
          </div>
          <div className="flex bg-slate-200/60 p-0.5 rounded-lg text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setAiTab('caption')}
              className={`px-2.5 py-1 rounded-md transition ${aiTab === 'caption' ? 'bg-white text-indigo-700 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Tạo bài viết
            </button>
            <button
              type="button"
              onClick={() => setAiTab('image')}
              className={`px-2.5 py-1 rounded-md transition ${aiTab === 'image' ? 'bg-white text-indigo-700 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Tạo ảnh đăng
            </button>
          </div>
        </div>

        {aiTab === 'caption' ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Nhập ý tưởng của bạn, AI sẽ tự viết bài đăng kèm bình luận kêu gọi hành động tối ưu nhất.</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Ví dụ: Giới thiệu sản phẩm sữa hạt tự nhiên giảm cân, tặng mã giảm 20%..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <div className="flex gap-2">
                <select
                  value={aiTone}
                  onChange={(e) => setAiTone(e.target.value)}
                  className="flex-1 sm:flex-none text-xs bg-white border border-slate-200 rounded-xl px-3 py-2.5 sm:py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium bg-white"
                >
                  <option value="friendly">Thân thiện</option>
                  <option value="professional">Chuyên nghiệp</option>
                  <option value="curious">Tò mò, Kích thích</option>
                  <option value="sale">Bán hàng, Ưu đãi</option>
                </select>
                <button
                  type="button"
                  disabled={isAiGenerating || !aiPrompt.trim()}
                  onClick={handleGenerateAiCaption}
                  className="flex-1 sm:flex-none bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-medium text-xs px-4 py-2.5 sm:py-2 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0"
                >
                  {isAiGenerating ? "Đang viết..." : "Tạo bài"}
                </button>
              </div>
            </div>
            {aiSuccessMsg && (
              <p className="text-xs text-emerald-600 font-medium">{aiSuccessMsg}</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Mô tả bức ảnh bạn muốn vẽ bằng AI chất lượng cao để tự động đính kèm vào bài viết mới.</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Mô tả ảnh: ví dụ 'A delicious milk tea cup on table, warm photorealistic style'..."
                value={aiImagePrompt}
                onChange={(e) => setAiImagePrompt(e.target.value)}
                className="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
              <div className="flex gap-2">
                <select
                  value={aiImageAspectRatio}
                  onChange={(e) => setAiImageAspectRatio(e.target.value)}
                  className="flex-1 sm:flex-none text-xs bg-white border border-slate-200 rounded-xl px-3 py-2.5 sm:py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium bg-white"
                >
                  <option value="1:1">Hình vuông (1:1)</option>
                  <option value="4:3">Ngang (4:3)</option>
                  <option value="16:9">Rộng (16:9)</option>
                  <option value="3:4">Đứng (3:4)</option>
                  <option value="9:16">Story/Reels (9:16)</option>
                </select>
                <button
                  type="button"
                  disabled={isAiImageGenerating || !aiImagePrompt.trim()}
                  onClick={handleGenerateAiImage}
                  className="flex-1 sm:flex-none bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-medium text-xs px-4 py-2.5 sm:py-2 rounded-xl transition flex items-center justify-center gap-1.5 shrink-0"
                >
                  {isAiImageGenerating ? "Đang vẽ..." : "Tạo ảnh"}
                </button>
              </div>
            </div>

            {aiImageError && (
              <p className="text-xs text-rose-600 font-medium">{aiImageError}</p>
            )}

            {aiImageSuccess && (
              <div className="bg-white border border-indigo-100 rounded-xl p-3 flex items-center gap-4 animate-fade-in">
                <img
                  src={aiImageSuccess}
                  alt="AI Generated Preview"
                  className="w-16 h-16 object-cover rounded-lg border border-slate-200"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800">Đã vẽ xong ảnh bằng AI!</p>
                  <p className="text-[10px] text-slate-400 truncate">{aiImageSuccess}</p>
                </div>
                <button
                  type="button"
                  onClick={handleApplyGeneratedImage}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-2 rounded-lg transition shrink-0 shadow-sm"
                >
                  Dùng ảnh này để đăng
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Composer Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Chọn Fanpage đăng bài</label>
          <select
            value={pageId}
            onChange={(e) => setPageId(e.target.value)}
            className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-medium"
            required
          >
            <option value="">-- Chọn một Facebook Page đã cấu hình --</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (ID: {p.id})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Nội dung bài viết (Caption / Message)</label>
          <textarea
            rows={4}
            placeholder="Viết nội dung bài đăng của bạn ở đây... Sử dụng hashtag và emojis để thu hút hơn."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-medium text-slate-600">Định dạng đính kèm (Media)</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const targetType = mediaType === "image" ? "none" : "image";
                setMediaType(targetType);
                setMediaFile(null);
                if (targetType === "none") setMediaLocalPath("");
              }}
              className={`py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition ${
                mediaType === "image"
                  ? "bg-blue-600 border-blue-700 text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Image className="w-4 h-4" />
              Ảnh bài đăng
            </button>
            <button
              type="button"
              onClick={() => {
                const targetType = mediaType === "video" ? "none" : "video";
                setMediaType(targetType);
                setMediaFile(null);
                setMediaLocalPath("");
              }}
              className={`py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition ${
                mediaType === "video"
                  ? "bg-purple-600 border-purple-700 text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Video className="w-4 h-4" />
              Video bài đăng
            </button>
          </div>

          {mediaType !== "none" && (
            <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 space-y-4 animate-fade-in">
              {/* Hiển thị preview trực quan nếu có file hoặc ảnh AI */}
              {((mediaFile && mediaPreviewUrl) || (mediaLocalPath && mediaType === "image")) ? (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Image className="w-4 h-4 text-indigo-600" />
                      Xem trước file đính kèm
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaFile(null);
                        setMediaLocalPath("");
                      }}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100/80 px-2.5 py-1.5 rounded-lg transition"
                    >
                      Xóa tệp
                    </button>
                  </div>

                  <div className="relative group max-w-md mx-auto rounded-xl overflow-hidden border border-slate-100 bg-slate-50 flex items-center justify-center">
                    {mediaType === "image" ? (
                      <img
                        src={mediaFile ? mediaPreviewUrl : mediaLocalPath}
                        alt="Media Preview"
                        className="max-h-72 w-full object-contain rounded-xl"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <video
                        src={mediaPreviewUrl}
                        className="max-h-72 w-full rounded-xl"
                        controls
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                    <span className="font-medium truncate max-w-[280px]">
                      {mediaFile ? mediaFile.name : `Ảnh tạo từ AI (${mediaLocalPath.split('/').pop()})`}
                    </span>
                    <span className="font-mono text-[11px] shrink-0">
                      {mediaFile ? `${(mediaFile.size / 1024).toFixed(1)} KB` : "AI Art 100%"}
                    </span>
                  </div>
                </div>
              ) : null}

              <p className="text-xs font-semibold text-slate-600">
                {((mediaFile && mediaPreviewUrl) || (mediaLocalPath && mediaType === "image")) ? "Hoặc đổi sang tệp khác:" : "Chọn tệp đính kèm:"}
              </p>
              
              <div 
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-5 text-center space-y-3 transition-all duration-200 cursor-pointer ${
                  isDragging 
                    ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]' 
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept={mediaType === 'image' ? "image/*" : "video/*"}
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-full transition duration-200">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-700">
                      {mediaFile ? `Đã chọn: ${mediaFile.name}` : `Kéo thả hoặc Nhấp để tải ${mediaType === 'image' ? 'ảnh' : 'video'} lên`}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Hỗ trợ kéo thả tệp hoặc nhấn <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[9px] font-mono text-slate-600">Ctrl + V</kbd> để dán ảnh trực tiếp từ bộ nhớ tạm
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-slate-50/80 border border-slate-200/60 rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 text-slate-700 font-semibold text-xs">
            <Calendar className="w-4 h-4 text-blue-600" />
            Lên lịch đăng bài tự động (Khung 24 giờ)
          </div>
          
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-12 sm:col-span-6 relative">
              <span className="absolute left-3 top-1 text-[9px] uppercase font-bold text-slate-400">Ngày đăng</span>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full text-xs border border-slate-200 rounded-xl pl-3 pr-2 pt-4 pb-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition font-semibold bg-white text-slate-800"
                required
              />
            </div>
            <div className="col-span-6 sm:col-span-3 relative">
              <span className="absolute left-3 top-1 text-[9px] uppercase font-bold text-slate-400">Giờ</span>
              <select
                value={scheduledHour}
                onChange={(e) => setScheduledHour(e.target.value)}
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
            <div className="col-span-6 sm:col-span-3 relative">
              <span className="absolute left-3 top-1 text-[9px] uppercase font-bold text-slate-400">Phút</span>
              <select
                value={scheduledMinute}
                onChange={(e) => setScheduledMinute(e.target.value)}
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
          <p className="text-[10px] text-slate-400 font-medium">Hệ thống sẽ tự động đăng bài viết đúng theo múi giờ địa phương bạn đã lên lịch.</p>
        </div>

        <div className="bg-blue-50/25 border border-blue-100 rounded-xl p-4 space-y-3">
          <label className="block text-xs font-semibold text-blue-900">
            Nội dung tự động bình luận ngay khi đăng thành công (Auto-Comment)
          </label>
          <textarea
            rows={2}
            placeholder="Nhập nội dung bạn muốn tự động bình luận vào bài viết ngay khi bài được đăng thành công..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            className="w-full text-sm bg-white border border-blue-200/50 rounded-xl px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-md hover:shadow-lg"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              Đang đăng ký lịch...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Lập lịch đăng bài & tự động bình luận
            </>
          )}
        </button>
      </form>
    </div>
  );
}
