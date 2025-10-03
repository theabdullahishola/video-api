import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import Redis from "ioredis";

const videoSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  duration: z.number().int().positive(),
  genre: z.string().min(1),
  tags: z.array(z.string()).optional(),
});

const querySchema = z.object({
  page: z.string().optional().default("1").transform(Number),
  limit: z.string().optional().default("10").transform(Number),
  genre: z.string().optional(),
  tags: z.string().optional(),
});

export function makeVideoController(prisma: PrismaClient, redis: Redis) {
  return {
    async addVideo(req: Request, res: Response) {
      try {
        const parsed = videoSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: "Problem creating video" });
        }

        const userId = (req as any).user.userId;
        const { title, description, duration, genre, tags } = parsed.data;

        const video = await prisma.video.create({
          data: {
            title,
            description,
            duration,
            genre,
            userId,
            tags: tags
              ? {
                  create: tags.map((tagName) => ({
                    tag: {
                      connectOrCreate: {
                        where: { name: tagName },
                        create: { name: tagName },
                      },
                    },
                  })),
                }
              : undefined,
          },
          include: { tags: { include: { tag: true } } },
        });

        return res.status(201).json(video);
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Problem creating video" });
      }
    },

    async getVideos(req: Request, res: Response) {
      try {
        const parsed = querySchema.safeParse(req.query);
        if (!parsed.success) {
          return res.status(400).json({ error: "Can't get videos" });
        }

        const { page, limit, genre, tags } = parsed.data;
        const skip = (page - 1) * limit;

        const filters: any = {};
        if (genre) filters.genre = genre;
        if (tags)
          filters.tags = { some: { tag: { name: { in: tags.split(",") } } } };

        const cacheKey = `videos:page=${page}:limit=${limit}:genre=${
          genre || "all"
        }:tags=${tags || "all"}`;

        const cachedData = await redis.get(cacheKey);
        if (cachedData) {
          console.log("Cache hit!");
          return res.json(JSON.parse(cachedData));
        }

        const videos = await prisma.video.findMany({
          where: filters,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: { tags: { include: { tag: true } } },
        });
        await redis.set(cacheKey, JSON.stringify(videos), "EX", 120);

        console.log("Cache miss. Data fetched from DB.");
        return res.json(videos);
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Can't get videos" });
      }
    },

    async updateVideo(req: Request, res: Response) {
      try {
        const { id } = req.params;
        const videoId = parseInt(id, 10);
        const userId = (req as any).user.userId;

        if (isNaN(videoId))
          return res.status(400).json({ error: "Invalid video ID" });

        const parsed = videoSchema.partial().safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: "Problem updating video" });
        }

        const video = await prisma.video.findUnique({ where: { id: videoId } });
        if (!video || video.userId !== userId) {
          return res.status(403).json({ message: "Not authorized" });
        }

        const updated = await prisma.video.update({
          where: { id: videoId },
          data: parsed.data,
          include: { tags: { include: { tag: true } } },
        });

        return res.json(updated);
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Problem updating video" });
      }
    },

    async deleteVideo(req: Request, res: Response) {
      try {
        const { id } = req.params;
        const videoId = parseInt(id, 10);
        const userId = (req as any).user.userId;

        if (isNaN(videoId))
          return res.status(400).json({ error: "Invalid video ID" });

        const video = await prisma.video.findUnique({ where: { id: videoId } });
        if (!video || video.userId !== userId) {
          return res.status(403).json({ message: "Not authorized" });
        }

        await prisma.video.delete({ where: { id: videoId } });
        return res.json({ message: "Video deleted" });
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Problem deleting video" });
      }
    },
  };
}
