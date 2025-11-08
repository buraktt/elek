import { QdrantClient } from '@qdrant/js-client-rest';
import { randomUUID } from 'crypto';
import 'dotenv/config';
import { MongoClient } from 'mongodb';

async function generateEmbeddings(questionId) {
  // Connect to MongoDB
  const mongoUri = process.env.MONGO_URI;
  const dbName = process.env.DB_NAME;
  const ollamaUrl = process.env.OLLAMA_URL;
  const qdrantHostname = process.env.QDRANT_HOSTNAME;
  const qdrantApiKey = process.env.QDRANT_API_KEY;
  const qdrantTlsEnabled = process.env.QDRANT_TLS_ENABLED;

  if (!mongoUri || !dbName || !ollamaUrl || !qdrantHostname || !qdrantApiKey || qdrantTlsEnabled === undefined) {
    throw new Error('MONGO_URI, DB_NAME, OLLAMA_URL, QDRANT_HOSTNAME, QDRANT_API_KEY, and QDRANT_TLS_ENABLED environment variables are required');
  }

  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db(dbName);

  const qdrantUrl = qdrantTlsEnabled === 'true' ? `https://${qdrantHostname}:6333` : `http://${qdrantHostname}:6333`;
  const qdrantClient = new QdrantClient({
    url: qdrantUrl,
    apiKey: qdrantApiKey,
  });

  // Ensure the 'questions' collection exists
  try {
    await qdrantClient.getCollection('questions');
  } catch (error) {
    if (error.status === 404) {
      await qdrantClient.createCollection('questions', {
        vectors: {
          size: 768,
          distance: 'Cosine'
        }
      });
      console.log('Created Qdrant collection "questions"');
    } else {
      throw error;
    }
  }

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

    // Insert into Qdrant
    await qdrantClient.upsert('questions', {
      wait: true,
      points: [
        {
          id: randomUUID(),
          vector: embedding,
          payload: {
            questionId: questionId,
            text: questionText,
            choices: choicesText,
            category: categoryText,
          }
        }
      ]
    });

    console.log('Embedding inserted into Qdrant successfully');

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