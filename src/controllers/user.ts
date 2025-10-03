import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword, comparePassword } from "../utils/hash";
import { generateToken } from "../utils/jwt";

const userSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

// Factory function that takes prisma as a dependency
export function makeUserController(prisma: PrismaClient) {
  return {
    async registerUser(req: Request, res: Response) {
      try {
        const parsed = userSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ errors: parsed.error.format() });
        }

        const { email, password } = parsed.data;
        const hashedPassword = await hashPassword(password);

        const user = await prisma.user.create({
          data: { email, password: hashedPassword },
        });

        return res.status(201).json({ message: "New user created", id: user.id });
      } catch (err: any) {
        console.error(err);
        if (err.code === "P2002") {
          return res.status(400).json({ message: "Email already exists" });
        }
        return res.status(500).json({ error: "Problem registering user" });
      }
    },

    async loginUser(req: Request, res: Response) {
      try {
        const parsed = userSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ errors: parsed.error.format() });
        }

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(400).json({ message: "Invalid email or password" });

        const isValid = await comparePassword(password, user.password);
        if (!isValid) return res.status(400).json({ message: "Invalid email or password" });

        const token = generateToken({ userId: user.id });
        return res.json({ token });
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Problem logging in" });
      }
    },

    async getProfile(req: Request, res: Response) {
      try {
        const userId = (req as any).user.userId;

        const user = await prisma.user.findUnique({
          where: { id: userId },
          include: { videos: { include: { tags: { include: { tag: true } } } } },
        });

        if (!user) return res.status(400).json({ message: "User not found" });

        return res.json({ id: user.id, email: user.email, videos: user.videos });
      } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Problem fetching profile" });
      }
    },
  };
}
