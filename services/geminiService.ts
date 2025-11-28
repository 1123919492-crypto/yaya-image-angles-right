
import { GoogleGenAI } from "@google/genai";
import { AspectRatio, ReferenceType } from "../types";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing. Please set process.env.API_KEY.");
  }
  return new GoogleGenAI({ apiKey });
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64Data = result.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = (error) => reject(error);
  });
};

export const generateEditedImage = async (
  imageFile: File,
  prompt: string,
  aspectRatio: AspectRatio = AspectRatio.SQUARE,
  styleReferenceFile?: File | null,
  referenceType: ReferenceType = ReferenceType.STYLE,
  stylePreset?: string
): Promise<string> => {
  const ai = getClient();
  const base64Image = await fileToBase64(imageFile);

  // Gemini 2.5 Flash Image is recommended for general image editing/generation
  const modelId = "gemini-2.5-flash-image";

  // Prepare contents
  const parts: any[] = [
    {
      inlineData: {
        data: base64Image,
        mimeType: imageFile.type,
      },
    }
  ];

  let finalPrompt = `Task: Re-imagine the first image based on the following instructions: ${prompt}.`;

  // If a style reference is provided, add it and update prompt based on type
  if (styleReferenceFile) {
    const base64Style = await fileToBase64(styleReferenceFile);
    parts.push({
      inlineData: {
        data: base64Style,
        mimeType: styleReferenceFile.type,
      },
    });
    
    // Add specific instruction based on Reference Type
    if (referenceType === ReferenceType.SUBJECT) {
       finalPrompt += " Use the second image as a SUBJECT REFERENCE. Maintain the appearance, clothing, and key features of the main character or object from this image in the new scene.";
    } else if (referenceType === ReferenceType.SCENE) {
       finalPrompt += " Use the second image as a SCENE/BACKGROUND REFERENCE. Maintain the environment, architecture, and location details from this image, but place the subject from the first image into it.";
    } else {
       // Default to STYLE
       finalPrompt += " Use the second image as a VISUAL STYLE REFERENCE (lighting, color palette, texture, art style) for the generated image.";
    }
  }

  // Append style preset instruction if provided (only if no style reference file is treating as style)
  // Or mix them if user wants. For now, we append it.
  if (stylePreset && stylePreset !== "无") {
      finalPrompt += ` Apply the following ARTISTIC STYLE to the image: ${stylePreset}.`;
  }

  // Add the text prompt last
  parts.push({ text: finalPrompt });

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: parts,
      },
      config: {
        imageConfig: {
            aspectRatio: aspectRatio
        }
      }
    });

    // Extract image from response
    // The response candidates contains content parts. We need to find the inlineData part.
    const candidates = response.candidates;
    if (!candidates || candidates.length === 0) {
      throw new Error("No candidates returned from Gemini.");
    }

    const contentParts = candidates[0].content.parts;
    let base64Result = "";

    for (const part of contentParts) {
      if (part.inlineData && part.inlineData.data) {
        base64Result = part.inlineData.data;
        // Construct a usable data URL
        const mimeType = part.inlineData.mimeType || "image/png";
        return `data:${mimeType};base64,${base64Result}`;
      }
    }

    if (!base64Result) {
      throw new Error("No image data found in the response.");
    }
    
    return ""; // Should be unreachable given the return above
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw new Error(error.message || "Failed to generate image.");
  }
};