import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { FacebookPage, ScheduledPost, ExecutionLog } from "./src/types";

const app = express();
const PORT = 3000;

// Ensure storage directories exist
const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);

const DB_PATH = path.join(DATA_DIR, "db.json");

// Default initial state
interface DatabaseSchema {
  pages: FacebookPage[];
  posts: ScheduledPost[];
  logs: ExecutionLog[];
}

function readDatabase(): DatabaseSchema {
  if (!fs.existsSync(DB_PATH)) {
    const defaultDb: DatabaseSchema = {
      pages: [],
      posts: [],
      logs: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultDb, null, 2), "utf-8");
    return defaultDb;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf-8"));
  } catch (error) {
    console.error("Database file corrupted, recreating...", error);
    return { pages: [], posts: [], logs: [] };
  }
}

function writeDatabase(db: DatabaseSchema) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf-8");
}

// Multer storage configuration for video and images
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  },
});
const upload = multer({ storage });

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "placeholder_key",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploaded files
app.use("/uploads", express.static(UPLOADS_DIR));

// ---------------- FB GRAPH API FUNCTIONS ----------------
async function executeFacebookPost(post: ScheduledPost, page: FacebookPage): Promise<{
  postId: string;
  commentId?: string;
  error?: string;
}> {
  if (!page.accessToken) {
    return {
      postId: "",
      error: "Không tìm thấy Access Token cho trang này."
    };
  }

  try {
    let postId = "";
    const pageId = page.id;
    const pageToken = page.accessToken;

    if (post.mediaType === "image") {
      let response;
      if (post.mediaLocalPath) {
        // Post with local image upload using multipart form-data
        const fullLocalPath = path.join(process.cwd(), post.mediaLocalPath);
        if (!fs.existsSync(fullLocalPath)) {
          throw new Error(`Media file not found on server: ${post.mediaLocalPath}`);
        }
        
        const fileBuffer = fs.readFileSync(fullLocalPath);
        const fileExt = path.extname(fullLocalPath).toLowerCase();
        let mimeType = "image/jpeg";
        if (fileExt === ".png") mimeType = "image/png";
        if (fileExt === ".gif") mimeType = "image/gif";

        const blob = new Blob([fileBuffer], { type: mimeType });
        const formData = new FormData();
        formData.append("source", blob, path.basename(fullLocalPath));
        formData.append("message", post.caption || "");
        formData.append("access_token", pageToken);

        response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/photos`, {
          method: "POST",
          body: formData,
        });
      } else if (post.mediaUrl) {
        // Post with external image URL
        const params = new URLSearchParams({
          url: post.mediaUrl,
          caption: post.caption || "",
          access_token: pageToken
        });
        response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/photos?${params.toString()}`, {
          method: "POST",
        });
      } else {
        throw new Error("No image URL or uploaded file provided for image post");
      }

      const resData = await response.json() as any;
      if (!response.ok || resData.error) {
        throw new Error(resData.error?.message || `FB Image upload failed: ${JSON.stringify(resData)}`);
      }
      postId = resData.post_id || resData.id; // Photos endpoints sometimes return {id, post_id}
    } 
    else if (post.mediaType === "video") {
      let response;
      if (post.mediaLocalPath) {
        // Post with local video upload using multipart form-data
        const fullLocalPath = path.join(process.cwd(), post.mediaLocalPath);
        if (!fs.existsSync(fullLocalPath)) {
          throw new Error(`Video file not found on server: ${post.mediaLocalPath}`);
        }

        const fileBuffer = fs.readFileSync(fullLocalPath);
        const blob = new Blob([fileBuffer], { type: "video/mp4" });
        const formData = new FormData();
        formData.append("source", blob, path.basename(fullLocalPath));
        formData.append("description", post.caption || "");
        formData.append("access_token", pageToken);

        response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/videos`, {
          method: "POST",
          body: formData,
        });
      } else if (post.mediaUrl) {
        // Post with external video URL
        const params = new URLSearchParams({
          file_url: post.mediaUrl,
          description: post.caption || "",
          access_token: pageToken
        });
        response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/videos?${params.toString()}`, {
          method: "POST",
        });
      } else {
        throw new Error("No video URL or uploaded file provided for video post");
      }

      const resData = await response.json() as any;
      if (!response.ok || resData.error) {
        throw new Error(resData.error?.message || `FB Video upload failed: ${JSON.stringify(resData)}`);
      }
      postId = resData.id;
    } 
    else {
      // Text-only status post
      const params = new URLSearchParams({
        message: post.caption || "",
        access_token: pageToken
      });
      const response = await fetch(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
        method: "POST",
        body: params
      });
      const resData = await response.json() as any;
      if (!response.ok || resData.error) {
        throw new Error(resData.error?.message || `FB Status post failed: ${JSON.stringify(resData)}`);
      }
      postId = resData.id;
    }

    // Now comment on the post immediately if a comment is specified
    let commentId = undefined;
    if (post.commentText || post.commentLink) {
      const fullComment = [post.commentText, post.commentLink].filter(Boolean).join("\n");
      const commentParams = new URLSearchParams({
        message: fullComment,
        access_token: pageToken
      });
      const commentResponse = await fetch(`https://graph.facebook.com/v19.0/${postId}/comments`, {
        method: "POST",
        body: commentParams
      });
      const commentData = await commentResponse.json() as any;
      if (commentResponse.ok && commentData.id) {
        commentId = commentData.id;
      } else {
        console.error("Facebook automated comment failed:", commentData.error || commentData);
      }
    }

    return { postId, commentId };
  } catch (error: any) {
    console.error("FB posting exception:", error);
    let errorMsg = error?.message || String(error);
    if (errorMsg.includes("publish_actions") || errorMsg.includes("deprecated")) {
      errorMsg = "Lỗi Token: Bạn đã nhập nhầm User Access Token thay vì Page Access Token! Facebook không cho phép đăng bài lên Trang bằng mã User Token cá nhân trực tiếp như vậy nữa. \n👉 ĐỂ SỬA LỖI: Trên trang Graph API Explorer, tại mục 'User or Page', bạn BẮT BUỘC phải bấm chọn đúng TRANG (Page) của bạn để lấy mã Page Token chuẩn.";
    }
    return { postId: "", error: errorMsg };
  }
}

// ---------------- BACKGROUND AUTOMATION WORKER ----------------
// Runs every 10 seconds to detect scheduled posts
setInterval(async () => {
  const initialDb = readDatabase();
  const now = new Date();
  
  const pendingPostIds = initialDb.posts
    .filter((post) => post.status === "scheduled" && new Date(post.scheduledTime) <= now)
    .map(post => post.id);

  for (const postId of pendingPostIds) {
    // 1. Read the very latest database state to avoid overwriting updates from previous loop iterations or API requests
    const db = readDatabase();
    const post = db.posts.find((p) => p.id === postId);
    
    // If post is no longer pending (e.g. deleted or already processed by some other means), skip it
    if (!post || post.status !== "scheduled") {
      continue;
    }

    // 2. Mark as posting and save immediately to database
    post.status = "posting";
    writeDatabase(db);

    const page = db.pages.find((p) => p.id === post.pageId);
    if (!page) {
      // Read again before saving failed state to avoid race conditions
      const failedDb = readDatabase();
      const targetPost = failedDb.posts.find((p) => p.id === postId);
      if (targetPost) {
        targetPost.status = "failed";
        targetPost.error = "Facebook Page configuration not found";
        
        failedDb.logs.unshift({
          id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          postId: postId,
          pageName: post.pageName,
          scheduledTime: post.scheduledTime,
          executedAt: new Date().toISOString(),
          status: "failed",
          action: "Post Executed",
          details: "Target Facebook Page was deleted or missing from settings.",
          error: "Facebook Page configuration not found"
        });
        writeDatabase(failedDb);
      }
      continue;
    }

    console.log(`Executing automatic schedule post [${post.id}] to page [${page.name}]...`);
    const result = await executeFacebookPost(post, page);

    // 3. Read again to get the most updated database after the potentially long async FB request completes
    const updatedDb = readDatabase();
    const targetPost = updatedDb.posts.find((p) => p.id === postId);
    if (targetPost) {
      if (result.postId) {
        targetPost.status = "completed";
        targetPost.facebookPostId = result.postId;
        targetPost.facebookCommentId = result.commentId;
        targetPost.executedAt = new Date().toISOString();
        
        let detailStr = `Successfully published to page. Post ID: ${result.postId}.`;
        if (result.commentId) {
          detailStr += ` Immediately commented on post with comment ID: ${result.commentId}.`;
        }

        updatedDb.logs.unshift({
          id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          postId: postId,
          pageName: post.pageName,
          scheduledTime: post.scheduledTime,
          executedAt: new Date().toISOString(),
          status: "success",
          action: "Post & Comment Published",
          details: detailStr
        });
      } else {
        targetPost.status = "failed";
        targetPost.error = result.error;
        targetPost.executedAt = new Date().toISOString();

        updatedDb.logs.unshift({
          id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          postId: postId,
          pageName: post.pageName,
          scheduledTime: post.scheduledTime,
          executedAt: new Date().toISOString(),
          status: "failed",
          action: "Publishing Failed",
          details: `Error publishing post: ${result.error}`,
          error: result.error
        });
      }
      writeDatabase(updatedDb);
    }
  }
}, 10000);


// ---------------- API ENDPOINTS ----------------

// Get configured FB Pages
app.get("/api/pages", (req, res) => {
  const db = readDatabase();
  res.json(db.pages);
});

// Add new Facebook Page configuration
app.post("/api/pages", async (req, res) => {
  const { id, name, accessToken } = req.body;
  if (!id || !name) {
    return res.status(400).json({ error: "Page ID and Name are required" });
  }

  const db = readDatabase();
  const existingIndex = db.pages.findIndex((p) => p.id === id);

  const newPage: FacebookPage = {
    id,
    name,
    accessToken: accessToken || "",
    addedAt: new Date().toISOString()
  };

  if (existingIndex > -1) {
    db.pages[existingIndex] = newPage;
  } else {
    db.pages.push(newPage);
  }

  writeDatabase(db);
  res.json({ success: true, page: newPage });
});

// Update Facebook Page configuration
app.put("/api/pages/:id", (req, res) => {
  const { id } = req.params;
  const { id: newId, name, accessToken } = req.body;
  if (!newId || !name) {
    return res.status(400).json({ error: "Page ID and Name are required" });
  }

  const db = readDatabase();
  const pageIndex = db.pages.findIndex((p) => p.id === id);
  if (pageIndex === -1) {
    return res.status(404).json({ error: "Page not found" });
  }

  const updatedPage: FacebookPage = {
    id: newId,
    name,
    accessToken: accessToken || "",
    addedAt: db.pages[pageIndex].addedAt || new Date().toISOString()
  };

  db.pages[pageIndex] = updatedPage;
  writeDatabase(db);
  res.json({ success: true, page: updatedPage });
});

// Delete Facebook Page configuration
app.delete("/api/pages/:id", (req, res) => {
  const { id } = req.params;
  const db = readDatabase();
  db.pages = db.pages.filter((p) => p.id !== id);
  writeDatabase(db);
  res.json({ success: true });
});

// Get scheduled posts
app.get("/api/posts", (req, res) => {
  const db = readDatabase();
  res.json(db.posts);
});

// Create scheduled post (supports both multipart media uploads and text links)
app.post("/api/posts", upload.single("mediaFile"), (req, res) => {
  try {
    const { pageId, caption, mediaType, mediaUrl, mediaLocalPath, scheduledTime, commentText, commentLink } = req.body;
    
    if (!pageId || !scheduledTime) {
      return res.status(400).json({ error: "Page target and scheduled time are required" });
    }

    const db = readDatabase();
    const page = db.pages.find((p) => p.id === pageId);
    if (!page) {
      return res.status(400).json({ error: "Target Facebook Page does not exist in your configured pages list" });
    }

    let localPath = undefined;
    if (req.file) {
      localPath = `/uploads/${req.file.filename}`;
    } else if (mediaLocalPath) {
      localPath = mediaLocalPath;
    }

    const newPost: ScheduledPost = {
      id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      pageId,
      pageName: page.name,
      caption: caption || "",
      mediaType: mediaType || "none",
      mediaUrl: mediaUrl || undefined,
      mediaLocalPath: localPath,
      scheduledTime: new Date(scheduledTime).toISOString(),
      commentText: commentText || "",
      commentLink: commentLink || "",
      status: "scheduled",
      createdAt: new Date().toISOString()
    };

    db.posts.unshift(newPost);
    writeDatabase(db);

    res.json({ success: true, post: newPost });
  } catch (error: any) {
    console.error("Error scheduling post:", error);
    res.status(500).json({ error: error.message || "Failed to schedule post" });
  }
});

// Edit / Update a scheduled post
app.put("/api/posts/:id", upload.single("mediaFile"), (req, res) => {
  try {
    const { id } = req.params;
    const { pageId, caption, scheduledTime, commentText, commentLink, mediaUrl, mediaType } = req.body;
    
    const db = readDatabase();
    const postIndex = db.posts.findIndex((p) => p.id === id);
    if (postIndex === -1) {
      return res.status(404).json({ error: "Post not found" });
    }

    const post = db.posts[postIndex];

    if (pageId && pageId !== post.pageId) {
      const page = db.pages.find((p) => p.id === pageId);
      if (!page) {
        return res.status(400).json({ error: "Target Facebook Page does not exist" });
      }
      post.pageId = pageId;
      post.pageName = page.name;
    }

    if (caption !== undefined) post.caption = caption;
    if (scheduledTime !== undefined) post.scheduledTime = new Date(scheduledTime).toISOString();
    if (commentText !== undefined) post.commentText = commentText;
    if (commentLink !== undefined) post.commentLink = commentLink;
    if (mediaType !== undefined) post.mediaType = mediaType;

    if (req.file) {
      post.mediaLocalPath = `/uploads/${req.file.filename}`;
      post.mediaUrl = undefined;
      if (req.file.mimetype.startsWith("video/")) {
        post.mediaType = "video";
      } else {
        post.mediaType = "image";
      }
    } else if (mediaUrl !== undefined) {
      post.mediaUrl = mediaUrl || undefined;
      if (mediaUrl) {
        post.mediaLocalPath = undefined;
      }
    }

    // If the post has failed or is scheduled, we can keep or reset its status
    if (post.status === "failed") {
      post.status = "scheduled";
      post.error = undefined;
    }

    writeDatabase(db);
    res.json({ success: true, post });
  } catch (error: any) {
    console.error("Error updating post:", error);
    res.status(500).json({ error: error.message || "Failed to update post" });
  }
});

// Cancel / Delete a scheduled post
app.delete("/api/posts/:id", (req, res) => {
  const { id } = req.params;
  const db = readDatabase();
  db.posts = db.posts.filter((p) => p.id !== id);
  writeDatabase(db);
  res.json({ success: true });
});

// Delete all scheduled posts
app.delete("/api/posts", (req, res) => {
  const db = readDatabase();
  db.posts = [];
  writeDatabase(db);
  res.json({ success: true });
});

// Get logs
app.get("/api/logs", (req, res) => {
  const db = readDatabase();
  res.json(db.logs);
});

// Clear execution logs
app.post("/api/logs/clear", (req, res) => {
  const db = readDatabase();
  db.logs = [];
  writeDatabase(db);
  res.json({ success: true });
});

// Gemini Caption and Automated Comment Generator
app.post("/api/generate-caption", async (req, res) => {
  const { topic, tone } = req.body;
  if (!topic) {
    return res.status(400).json({ error: "Post topic description is required" });
  }

  try {
    const prompt = `Write a Facebook page post and an accompanying immediate automated comment about the following topic.
Topic: "${topic}"
Tone of voice: ${tone || "engaging, friendly"}

Return your response strictly as a JSON object with two fields:
- "caption": Write a compelling, highly readable Facebook post caption with line breaks and appropriate emojis.
- "comment": Write an inviting, supportive comment to pin immediately after publishing, encouraging users to check out links or details.

JSON response:`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const resultText = response.text || "{}";
    const resultJson = JSON.parse(resultText);
    res.json(resultJson);
  } catch (error: any) {
    console.error("Gemini caption generation error:", error);
    res.status(500).json({ error: "Failed to generate AI content" });
  }
});

// Gemini Image Generator
app.post("/api/generate-image", async (req, res) => {
  const { prompt, aspectRatio } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: "Yêu cầu cung cấp mô tả (prompt) để tạo ảnh." });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [
          {
            text: prompt,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio || "1:1",
        },
      },
    });

    let base64Data = "";
    if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          base64Data = part.inlineData.data;
          break;
        }
      }
    }

    if (!base64Data) {
      return res.status(500).json({ error: "Không nhận được dữ liệu ảnh từ mô hình AI." });
    }

    // Save image to uploads directory
    const buffer = Buffer.from(base64Data, "base64");
    const filename = `ai-image-${Date.now()}-${Math.round(Math.random() * 1e5)}.png`;
    const filepath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filepath, buffer);

    const relativePath = `/uploads/${filename}`;
    res.json({ success: true, imageUrl: relativePath });
  } catch (error: any) {
    console.error("Gemini image generation error:", error);
    res.status(500).json({ error: error.message || "Lỗi tạo ảnh từ AI." });
  }
});

// ---------------- VITE MIDDLEWARE SETUP ----------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });
}

startServer();
