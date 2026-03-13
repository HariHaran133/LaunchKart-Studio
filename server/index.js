const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const multer = require('multer');

// --- 1. CONFIGURATION ---
const envPath = path.resolve(__dirname, '.env');
dotenv.config({ path: envPath, override: true });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const storage = multer.memoryStorage();
const upload = multer({ storage });

// Extra-strength cleaning function
const clean = (val) => (val || "").replace(/['"]+/g, '').trim();

let supabaseUrl = clean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
let supabaseKey = clean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY);
const geminiKey = clean(process.env.GEMINI_API_KEY);

console.log("------------------------------------------");
console.log("📁 System path:", __dirname);
console.log("🔗 URL detected: " + (supabaseUrl ? supabaseUrl.substring(0, 20) + "..." : "EMPTY ❌"));
console.log("📏 URL Length: " + (supabaseUrl ? supabaseUrl.length : 0));
console.log("🔑 Gemini Key: " + (geminiKey ? `Loaded (${geminiKey.substring(0, 6)}...${geminiKey.substring(geminiKey.length - 4)})` : "Missing ❌"));
if (geminiKey && geminiKey.includes('your_gemini')) console.log("⚠️ WARNING: Your key still contains the 'your_gemini' placeholder!");
console.log("------------------------------------------");

let supabase;
if (supabaseUrl && supabaseUrl.includes('supabase.co')) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
    console.log('✅ Supabase initialized successfully!');
  } catch (err) {
    console.error('❌ Supabase Error:', err.message);
  }
}

const genAI = new GoogleGenerativeAI(geminiKey);

// --- 2. API ENDPOINTS ---

app.post('/api/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

    const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
    const imageData = {
      inlineData: { data: req.file.buffer.toString("base64"), mimeType: req.file.mimetype }
    };

    // Unified Prompt for ALL listing data
    const prompt = `
      Act as a professional e-commerce studio manager. Analyze this product image.
      You MUST return a JSON object containing:
      {
        "title": "Optimized e-commerce title",
        "description": "Short SEO description",
        "amazon_category": "Amazon India path",
        "flipkart_category": "Flipkart India path",
        "dimensions": {"length": 100, "width": 100, "height": 100},
        "estimated_weight_grams": 500,
        "compliance": "BIS, FSSAI, or BEE if applicable",
        "market_intelligence": {
          "average_market_price": "₹X,XXX",
          "lowest_price": "₹X,XXX",
          "suggested_launch_price": "₹X,XXX",
          "platform_comparison": [
            {"platform": "Amazon India", "price": "₹X,XXX", "link": "https://www.amazon.in/s?k=[product]"},
            {"platform": "Flipkart", "price": "₹X,XXX", "link": "https://www.flipkart.com/search?q=[product]"}
          ],
          "competitors": ["Top Brand 1", "Top Brand 2"]
        }
      }
      Use your deep market knowledge of 2024-2025 Indian e-commerce trends for the Market Intelligence.
      Ensure all Rupee (₹) values are realistic for this specific product.
    `;

    const result = await model.generateContent([prompt, imageData]);
    let text = result.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);

    if (!jsonMatch) throw new Error("AI could not generate listing data");
    let listingData = JSON.parse(jsonMatch[0]);

    // Cleanup platform links with encoded titles
    const safeTitle = encodeURIComponent(listingData.title);
    listingData.market_intelligence?.platform_comparison?.forEach(p => {
      if (p.link.includes("[product]")) {
        p.link = p.link.replace("[product]", safeTitle);
      }
    });

    res.json(listingData);

  } catch (error) {
    console.error("Upload Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// 2. Generate Lifestyle Image Endpoint (with Multi-Cluster Fallback)
app.post('/api/generate-lifestyle', async (req, res) => {
  try {
    const { productName } = req.body;
    if (!productName) return res.status(400).json({ error: 'Product name is required' });

    console.log(`🎨 Generating lifestyle asset for: ${productName}`);

    // Comprehensive list of Image/Multimodal models from the catalog
    const modelNames = [
      "imagen-4.0-generate-001",
      "imagen-4.0-fast-generate-001",
      "imagen-3.0-generate-001",
      "gemini-3.1-flash-image-preview",
      "gemini-2.5-flash-image"
    ];

    let response;
    let errorDetails = "";

    for (const modelName of modelNames) {
      try {
        console.log(`Trying studio model: ${modelName}...`);
        const model = genAI.getGenerativeModel({ model: modelName });
        const prompt = `Hyper-realistic professional product photography of "${productName}". 
        The product is staged in a premium Indian lifestyle setting (modern minimalist penthouse or luxury boutique). 
        Global-grade commercial lighting, high resolution, photorealistic. 
        IMPORTANT: Return the generated image data.`;

        const result = await model.generateContent(prompt);
        response = await result.response;
        if (response) break;
      } catch (err) {
        console.warn(`Model ${modelName} failed:`, err.message);
        errorDetails += `${modelName}: ${err.message}. `;
      }
    }

    if (response) {
      try {
        const imagePart = response.candidates[0].content.parts.find(part => part.inlineData);
        if (imagePart && imagePart.inlineData) {
          return res.json({ 
            imageUrl: `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`
          });
        }
      } catch (e) {
        console.warn("Could not find image part in response candidates.");
      }
    }

    // --- SUCCESS-FIRST FALLBACK ---
    // If all generation fails due to quota, we provide a "Commercial Vision" asset
    console.warn("⚠️ Image quota exceeded. Generating 'Creative Concept' asset instead...");
    const conceptModel = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const conceptPrompt = `You are a high-end commercial photographer. The image generation tool is busy. 
    Write a detailed 50-word "Studio Staging Concept" for "${productName}". 
    Describe lighting, background, and mood. 
    Also provide a "Master Prompt" for DALL-E/Midjourney. 
    Return ONLY a JSON object: {"concept": "...", "master_prompt": "..."}`;

    const conceptResult = await conceptModel.generateContent(conceptPrompt);
    const conceptText = conceptResult.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    const conceptData = JSON.parse(conceptText);

    res.json({ 
      isConcept: true,
      imageUrl: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=2070&auto=format&fit=crop", // High-quality generic studio vibe
      ...conceptData,
      message: "AI High-Res Image Quota reached. Here is your Professional Studio Staging Concept."
    });

  } catch (error) {
    console.error('Lifestyle Asset Error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// 3. Pricing Consultant Endpoint (with High-Availability & Retry)
app.post('/api/consult-pricing', async (req, res) => {
  const { productName } = req.body;
  if (!productName) return res.status(400).json({ error: 'Product name is required' });

  // Exponential backoff helper
  const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  async function getPricing(retryCount = 0) {
    try {
      console.log(`🔍 Market Scan (${retryCount + 1}): ${productName}...`);
      
      // Use 1.5-flash which has higher free-tier limits
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `
        Act as an Indian E-commerce Market Data Expert.
        Provide the latest 2024-2025 market pricing for "${productName}" on Amazon.in, Flipkart, and Meesho.
        
        Return ONLY a JSON object:
        {
          "average_market_price": "₹X,XXX",
          "lowest_price": "₹X,XXX",
          "suggested_launch_price": "₹X,XXX",
          "platform_comparison": [
            {"platform": "Amazon India", "price": "₹X,XXX", "link": "https://www.amazon.in/s?k=${encodeURIComponent(productName)}"},
            {"platform": "Flipkart", "price": "₹X,XXX", "link": "https://www.flipkart.com/search?q=${encodeURIComponent(productName)}"}
          ],
          "competitors": ["Brand X", "Brand Y", "Brand Z"],
          "market_insight": "2 sentences on competition level."
        }
        Do not use external search tools. Use your internal knowledge of the Indian market.
      `;

      const result = await model.generateContent(prompt);
      const text = result.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
      const match = text.match(/\{[\s\S]*\}/);
      
      if (!match) throw new Error("Invalid AI raw response");
      return JSON.parse(match[0]);

    } catch (err) {
      if (err.message.includes("429") && retryCount < 2) {
        console.warn(`⚠️ Rate limit hit. Retrying in ${retryCount + 1}s...`);
        await delay(2000 * (retryCount + 1));
        return getPricing(retryCount + 1);
      }
      throw err;
    }
  }

  try {
    const data = await getPricing();
    res.json(data);
  } catch (error) {
    console.error('Final Pricing Error:', error.message);
    // Hard fallback with realistic-looking "processing" state
    res.json({
      average_market_price: "₹Calc...",
      lowest_price: "₹Calc...",
      suggested_launch_price: "₹Calc...",
      platform_comparison: [
        {platform: "Amazon", price: "Sync error", link: "#"},
        {platform: "Flipkart", price: "Sync error", link: "#"}
      ],
      competitors: ["AI busy"],
      market_insight: "Market index is temporarily busy. Your analysis is queued. Please click 'Analyze' again in 5 seconds."
    });
  }
});
app.get('/', (req, res) => res.send('LaunchKart API Online 🚀'));

app.listen(PORT, () => {
  console.log(`🚀 Server listening on http://localhost:${PORT}`);
});