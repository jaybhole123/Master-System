import { handleChat } from '../src/chatbot/server/chatHandler.js'

// Vercel Serverless Function for /api/chat (read-only data chatbot; streams Server-Sent Events)
export default async function handler(req, res) {
  return handleChat(req, res, process.env)
}
