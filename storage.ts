import fs from "fs";
import path from "path";
import { prisma } from "./prisma";

// Saves an uploaded ticket in the database and returns the link to store on the request.
export async function storeTicket(file: Express.Multer.File): Promise<string> {
  const saved = await prisma.ticketFile.create({
    data: { mimetype: file.mimetype, data: fs.readFileSync(file.path) },
  });
  try { fs.unlinkSync(file.path); } catch { /* the temporary copy is already gone */ }
  return `/uploads/tickets/${saved.id}${path.extname(file.filename)}`;
}
