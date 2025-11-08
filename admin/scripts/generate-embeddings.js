import 'dotenv/config';
import { MongoClient } from 'mongodb';

async function generateEmbeddings(questionId) {
  // Connect to MongoDB
  const mongoUri = process.env.MONGO_URI;
  const dbName = process.env.DB_NAME;
  const ollamaUrl = process.env.OLLAMA_URL;

  if (!mongoUri || !dbName || !ollamaUrl) {
    throw new Error('MONGO_URI, DB_NAME, and OLLAMA_URL environment variables are required');
  }

  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db(dbName);

  try {
    // Find the question
    const question = await db.collection('questions').findOne({ _id: questionId });
    if (!question) {
      throw new Error(`Question with ID ${questionId} not found`);
    }

    const questionText = question.text;
    const choicesText = question.choices.map(choice => choice.text).join(', ');
    const categoryText = question.category;

    const prompt = `Question: ${questionText}\nChoices: ${choicesText}\nCategory: ${categoryText}`;

    // Call Ollama API for embeddings
    const response = await fetch(`${ollamaUrl}/api/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: prompt,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const embedding = data.embedding;

    // Log the vector to console
    console.log('Embedding vector:', embedding);

  } finally {
    await client.close();
  }
}

// Get questionId from command line arguments
const questionId = process.argv[2];
if (!questionId) {
  console.error('Usage: node scripts/generate-embeddings.js <questionId>');
  process.exit(1);
}

generateEmbeddings(questionId).catch(console.error);