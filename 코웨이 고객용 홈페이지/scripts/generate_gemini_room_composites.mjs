import fs from "node:fs";
import path from "node:path";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  throw new Error("GEMINI_API_KEY is not available. Confirm that the Google Gemini connector is enabled.");
}

const assetRoot = "/home/ubuntu/webdev-static-assets";
const productRoot = path.join(assetRoot, "coway");
const outputRoot = path.join(assetRoot, "gemini-composites");
fs.mkdirSync(outputRoot, { recursive: true });

const asImagePart = (filename) => ({
  type: "image",
  mime_type: "image/png",
  data: fs.readFileSync(path.join(productRoot, filename)).toString("base64"),
});

const jobs = [
  {
    filename: "living-room-integrated.jpg",
    references: ["air-purifier.png", "massage-chair.png", "dehumidifier.png"],
    prompt: `Create a photorealistic 16:9 editorial interior image for a Korean rental-home website. The supplied reference images are the exact air purifier, reclining massage chair, and dehumidifier that must be placed in the room. Preserve their product shape, material, proportions, and recognizable design. Compose a sunlit Korean living room with warm oak flooring, oatmeal upholstery, and soft natural window light. The products must be physically installed with correct scale, believable floor contact shadows, ambient reflections, matching lens perspective, and natural occlusion behind furniture. Keep quiet negative space on the left for website copy. No people, no labels, no UI, no text. Avoid product cutouts, floating items, catalog studio staging, collages, hard alpha edges, or unrealistic lighting.`,
  },
  {
    filename: "kitchen-integrated.jpg",
    references: ["water-purifier.png", "induction.png"],
    prompt: `Create a photorealistic 16:9 editorial interior image for a Korean rental-home website. The supplied reference images are the exact water purifier and induction cooker that must be placed in the room. Preserve their product shape, material, proportions, and recognizable design. Compose a natural-light Korean kitchen with pale stone counters and light oak cabinetry. Integrate the water purifier and induction cooker as if professionally installed: accurate counter contact shadows, scale, reflections, lens perspective, and depth. Keep quiet negative space on the left for website copy. No people, no labels, no UI, no text. Avoid product cutouts, floating items, catalog studio staging, collages, hard alpha edges, or unrealistic lighting.`,
  },
  {
    filename: "bathroom-integrated.jpg",
    references: ["bidet.png", "water-softener.png"],
    prompt: `Create a photorealistic 16:9 editorial interior image for a Korean rental-home website. The supplied reference images are the exact bidet and water softener that must be placed in the room. Preserve their product shape, material, proportions, and recognizable design. Compose a serene beige-stone Korean bathroom with a frosted daylight window and calm warm materials. Integrate the products as if properly installed: accurate floor and wall contact shadows, subtle tile reflections, consistent lens perspective, and believable depth. Keep quiet negative space on the left for website copy. No people, no labels, no UI, no text. Avoid product cutouts, floating items, catalog studio staging, collages, hard alpha edges, or unrealistic lighting.`,
  },
];

async function generate(job) {
  const payload = {
    model: "gemini-3.1-flash-image",
    input: [{ type: "text", text: job.prompt }, ...job.references.map(asImagePart)],
    response_format: {
      type: "image",
      mime_type: "image/jpeg",
      aspect_ratio: "16:9",
      image_size: "2K",
    },
  };

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(`${job.filename}: ${body?.error?.message ?? `Gemini API error ${response.status}`}`);
  }
  const imageData = body?.output_image?.data;
  if (!imageData) {
    throw new Error(`${job.filename}: Gemini returned no output image.`);
  }
  const outputPath = path.join(outputRoot, job.filename);
  fs.writeFileSync(outputPath, Buffer.from(imageData, "base64"));
  console.log(`Generated ${outputPath}`);
}

for (const job of jobs) {
  await generate(job);
}
