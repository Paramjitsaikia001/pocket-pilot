import { GoogleGenerativeAI } from "@google/generative-ai";
import { Transaction } from "../types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function getSpendingAdvice(transactions: Transaction[], profileName: string) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" });

  const summary = transactions.map(t => ({
    title: t.title,
    amount: t.amount,
    category: t.category,
    type: t.type,
    date: t.date.toDate().toLocaleDateString()
  }));

  const prompt = `
    You are a professional financial advisor. Analyze the following monthly transactions for ${profileName} and provide 3-4 concise, actionable spending tips.
    Keep the advice encouraging and specific to the data. Use currency symbols as appropriate.
    
    Transactions:
    ${JSON.stringify(summary)}

    Format the response as a markdown-friendly list.
  `;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (error) {
    console.error("Error getting AI advice:", error);
    return "I couldn't analyze your spending right now. Try adding more transactions!";
  }
}
