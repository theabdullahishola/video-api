import { makeVideoController } from "../src/controllers/video";
import { PrismaClient } from "@prisma/client";
import { Request, Response } from "express";

jest.mock("@prisma/client", () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => ({
      video: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    })),
  };
});

const prisma = new PrismaClient();
const { addVideo, getVideos, updateVideo, deleteVideo } = makeVideoController(prisma);

describe("Video Controller", () => {
  let req: Partial<Request>;
  let res: Partial<Response>;

  beforeEach(() => {
    req = {};
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  });

  // ADD
  it("should create a new video", async () => {
    req.body = { title: "Funny Video", description: "LOL", duration: 120, genre: "Comedy" };
    (req as any).user = { userId: 1 };
    (prisma.video.create as jest.Mock).mockResolvedValue({ id: 1, title: "Funny Video" });

    await addVideo(req as Request, res as Response);

    expect(prisma.video.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 1, title: "Funny Video" });
  });

  it("should handle error when creating a video", async () => {
    req.body = { title: "Error Video" };
    (req as any).user = { userId: 1 };
    (prisma.video.create as jest.Mock).mockRejectedValue(new Error("DB error"));

    await addVideo(req as Request, res as Response);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Problem creating video" });
  });

  // GET
  it("should return a list of videos", async () => {
    req.query = { page: "1", limit: "2" };
    (prisma.video.findMany as jest.Mock).mockResolvedValue([{ id: 1, title: "Video 1" }]);

    await getVideos(req as Request, res as Response);

    expect(res.json).toHaveBeenCalledWith([{ id: 1, title: "Video 1" }]);
  });

  it("should handle error when fetching videos", async () => {
    (prisma.video.findMany as jest.Mock).mockRejectedValue(new Error("DB error"));

    await getVideos(req as Request, res as Response);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Can't get videos" });
  });

  
    // UPDATE
    it("should update a video if user owns it", async () => {
        req = { params: { id: "1" }, body: { title: "Updated" }, user: { userId: 1 } } as any;
        (prisma.video.findUnique as jest.Mock).mockResolvedValue({ id: 1, userId: 1 });
        (prisma.video.update as jest.Mock).mockResolvedValue({ id: 1, title: "Updated" });
    
        await updateVideo(req as Request, res as Response);
    
        expect(prisma.video.update).toHaveBeenCalled();
        expect(res.json).toHaveBeenCalledWith({ id: 1, title: "Updated" });
      });
    
      it("should return 403 if user does not own the video", async () => {
        req = { params: { id: "1" }, body: { title: "Hack" }, user: { userId: 2 } } as any;
        (prisma.video.findUnique as jest.Mock).mockResolvedValue({ id: 1, userId: 1 });
    
        await updateVideo(req as Request, res as Response);
    
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({ message: "Not authorized" });
      });
    
      // DELETE
      it("should delete a video if user owns it", async () => {
        req = { params: { id: "1" }, user: { userId: 1 } } as any;
        (prisma.video.findUnique as jest.Mock).mockResolvedValue({ id: 1, userId: 1 });
        (prisma.video.delete as jest.Mock).mockResolvedValue({ id: 1 });
    
        await deleteVideo(req as Request, res as Response);
    
        expect(prisma.video.delete).toHaveBeenCalledWith({ where: { id: 1 } });
        expect(res.json).toHaveBeenCalledWith({ message: "Video deleted" });
      });
    
      it("should return 403 if user does not own the video", async () => {
        req = { params: { id: "1" }, user: { userId: 2 } } as any;
        (prisma.video.findUnique as jest.Mock).mockResolvedValue({ id: 1, userId: 1 });
    
        await deleteVideo(req as Request, res as Response);
    
        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({ message: "Not authorized" });
      });
});
