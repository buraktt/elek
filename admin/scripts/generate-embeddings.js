import { QdrantClient } from '@qdrant/js-client-rest';
import { randomUUID } from 'crypto';
import 'dotenv/config';
import { MongoClient } from 'mongodb';

async function processAllQuestions() {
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
    // Get all questions
    const questions = await db.collection('questions').find({}).toArray();
    console.log(`Found ${questions.length} questions to process`);

    for (const question of questions) {
      try {
        const questionId = question._id;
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

        console.log(`Processed question ${questionId}`);
      } catch (error) {
        console.error(`Failed to process question ${question._id}:`, error.message);
      }
    }

    console.log('All questions processed');
  } finally {
    await client.close();
  }
}

processAllQuestions().catch(console.error);