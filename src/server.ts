import express from "express";
import { PrismaClient } from "@prisma/client";
import { makeUserController } from "./controllers/user";
import { makeVideoController } from "./controllers/video";
import { authMiddleware } from "./middlewares/auth";
import morgan from "morgan";

import Redis from "ioredis"; //introducing caching with redis
const redis = new Redis();

const prisma = new PrismaClient();
const userController = makeUserController(prisma);
const videoController = makeVideoController(prisma,redis);

const app = express();
app.use(express.json());
app.use(morgan("dev"));

// User routes
app.post("/register", userController.registerUser);
app.post("/login", userController.loginUser);
app.get("/profile", authMiddleware, userController.getProfile);

// Video routes
app.post("/videos", authMiddleware, videoController.addVideo);
app.get("/videos", videoController.getVideos);
app.put("/videos/:id", authMiddleware, videoController.updateVideo);
app.delete("/videos/:id", authMiddleware, videoController.deleteVideo);

app.get("/", (req, res) => res.send("Hello from Video API"));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
