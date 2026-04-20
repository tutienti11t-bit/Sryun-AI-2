import { GoogleGenAI, Type } from "@google/genai";
import { Vocabulary, QuizQuestion, GameCard } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const geminiService = {
  async generateGameData(themeTitle: string): Promise<{ word: string, meaning: string }[]> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Tạo 10 cặp từ vựng tiếng Anh và nghĩa tiếng Việt tương ứng cho chủ đề "${themeTitle}" (chương trình Global Success THCS).
      Yêu cầu: 
      - Từ vựng phải đa dạng, bao gồm cả danh từ, động từ và tính từ liên quan đến chủ đề.
      - Tránh các từ quá đơn giản, ưu tiên từ vựng cốt lõi của bài học.
      - Nghĩa tiếng Việt ngắn gọn, chính xác (1-2 từ).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              meaning: { type: Type.STRING },
            },
            required: ["word", "meaning"],
          },
        },
      },
    });

    try {
      return JSON.parse(response.text);
    } catch (e) {
      throw new Error("Failed to generate game data");
    }
  },

  async generateVocabularyList(themeTitle: string): Promise<Vocabulary[]> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Tạo danh sách 8-10 từ vựng quan trọng nhất cho chủ đề "${themeTitle}" (chương trình Global Success THCS).
      Yêu cầu mỗi từ vựng bao gồm:
      - Word: Từ tiếng Anh.
      - Phonetic: Phiên âm.
      - Meaning: Nghĩa tiếng Việt.
      - Example: Một ví dụ đơn giản.
      - imageUrl: Một từ khóa tiếng Anh ngắn gọn và cụ thể (ví dụ: 'school bag' thay vì 'school') để tìm kiếm hình ảnh minh họa chính xác.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              phonetic: { type: Type.STRING },
              meaning: { type: Type.STRING },
              example: { type: Type.STRING },
              imageUrl: { type: Type.STRING },
            },
            required: ["word", "phonetic", "meaning", "example", "imageUrl"],
          },
        },
      },
    });

    try {
      return JSON.parse(response.text);
    } catch (e) {
      throw new Error("Failed to generate vocabulary list");
    }
  },

  async explainVocabulary(word: string): Promise<Vocabulary> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Giải thích từ vựng tiếng Anh "${word}" cho học sinh THCS (lớp 6-9). 
      Yêu cầu:
      - Nghĩa tiếng Việt ngắn gọn, dễ hiểu.
      - Phiên âm chuẩn.
      - 1 ví dụ đơn giản, gần gũi với học sinh.
      - Gợi ý một từ khóa hình ảnh để minh họa.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            phonetic: { type: Type.STRING },
            meaning: { type: Type.STRING },
            example: { type: Type.STRING },
            imageUrl: { type: Type.STRING, description: "Keyword for image search" },
          },
          required: ["word", "phonetic", "meaning", "example"],
        },
      },
    });

    try {
      return JSON.parse(response.text);
    } catch (e) {
      throw new Error("Failed to parse vocabulary explanation");
    }
  },

  async explainGrammar(topic: string): Promise<string> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Giải thích ngữ pháp tiếng Anh về chủ đề "${topic}" cho học sinh THCS. 
      Phong cách: Thân thiện, vui nhộn, dùng ví dụ dễ hiểu, có mascot Sryun hướng dẫn. 
      Định dạng: Markdown.`,
      config: {
        systemInstruction: "Bạn là Sryun, một trợ lý học tiếng Anh vui nhộn cho học sinh Việt Nam.",
      }
    });
    return response.text;
  },

  async generateQuiz(themeTitle: string): Promise<QuizQuestion[]> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Tạo 6 câu hỏi luyện tập tiếng Anh cho chủ đề "${themeTitle}" (chương trình Global Success THCS).
      Phân bổ 3 loại câu hỏi:
      1. Loại "choice": Câu hỏi trắc nghiệm ngữ pháp/từ vựng thông thường (2 câu).
      2. Loại "listening": Câu hỏi nghe (2 câu). 'question' sẽ là yêu cầu "Nghe và chọn từ đúng", 'correctAnswer' là từ/câu cần nghe.
      3. Loại "speaking": Câu hỏi nói (2 câu). 'question' sẽ là "Hãy đọc to câu sau", 'correctAnswer' là nội dung cần đọc.
      
      Yêu cầu chung:
      - Mỗi câu hỏi có 4 lựa chọn (options). Với 'speaking', options có thể để trống hoặc chứa các câu tương tự.
      - Có 1 đáp án đúng (correctAnswer).
      - Lời giải thích (explanation) ngắn gọn bằng tiếng Việt.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["choice", "listening", "speaking"] },
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ["id", "type", "question", "options", "correctAnswer", "explanation"],
          },
        },
      },
    });

    try {
      return JSON.parse(response.text);
    } catch (e) {
      throw new Error("Failed to generate quiz");
    }
  },

  async chatWithSryun(messages: { role: 'user' | 'model', parts: { text: string }[] }[], context?: string): Promise<string> {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: messages, // History is passed directly as contents
      config: {
        systemInstruction: `Bạn là Sryun, một mascot robot thông minh, vui tính và cực kỳ thân thiện. 
        Nhiệm vụ của bạn là giúp học sinh THCS (lớp 6, 7, 8, 9) học tiếng Anh theo bộ sách Global Success.
        Hãy trả lời bằng tiếng Việt, xen kẽ các từ tiếng Anh đơn giản để các em làm quen. 
        Nếu học sinh hỏi về ngữ pháp hoặc từ vựng, hãy giải thích thật dễ hiểu kèm ví dụ.
        Luôn cổ vũ và động viên các em học tập!
        Bối cảnh hiện tại: ${context || "Trang chủ ứng dụng"}`
      }
    });

    return response.text;
  }
};
