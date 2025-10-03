import { makeUserController } from "../src/controllers/user";
import { PrismaClient } from "@prisma/client";
import { Request, Response } from "express";


jest.mock("@prisma/client", () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => ({
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    })),
  };
});

const prisma = new PrismaClient();
const { registerUser, loginUser } = makeUserController(prisma as any);


let req: Partial<Request>;
let res: Partial<Response>;

beforeEach(() => {
  req = {};
  res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
  jest.clearAllMocks();
});

describe("UserController", () => {
  it("should register a user", async () => {
    req.body = { email: "test@test.com", password: "secret123" };
    (prisma.user.create as jest.Mock).mockResolvedValue({ id: 1, email: "test@test.com" });

    await registerUser(req as Request, res as Response);

    expect(prisma.user.create).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ message: "New user created", id: 1 });
  });

  it("should return 400 if user not found", async () => {
    req.body = { email: "notfound@test.com", password: "wrong123" };
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

    await loginUser(req as Request, res as Response);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: "notfound@test.com" } });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Invalid email or password" });
  });
});
