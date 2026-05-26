import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI('AIzaSyBxszIE8krR6xb7EfD9VJHNNy26kYlT8zI');

export type AITask = {
  id: string;
  title: string;
  description: string;
  assignedTo: string[];
  deadline: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
};

export type MemberProfile = {
  uid: string;
  name: string;
  strengths: string[];
  interests: string[];
  workStyle: string;
  preferredTasks: string[];
};

type GenerateTasksInput = {
  projectTitle: string;
  projectDescription: string;
  aiDescription: string;
  deadline: string;
  members: MemberProfile[];
  fileNames: string[];
};

export async function generateTasks(input: GenerateTasksInput): Promise<AITask[]> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const membersInfo = input.members.map(m => {
    const parts = [`- ${m.name} (uid: ${m.uid})`];
    if (m.strengths.length > 0) parts.push(`  Styrkor: ${m.strengths.join(', ')}`);
    if (m.interests.length > 0) parts.push(`  Intressen: ${m.interests.join(', ')}`);
    if (m.workStyle) parts.push(`  Arbetsstil: ${m.workStyle}`);
    if (m.preferredTasks.length > 0) parts.push(`  Föredragna uppgifter: ${m.preferredTasks.join(', ')}`);
    return parts.join('\n');
  }).join('\n');

  const prompt = `Du är en projektplanerare. Baserat på följande projektinformation, skapa en lista med uppgifter som behöver göras. Tilldela uppgifter till medlemmarna baserat på deras styrkor, intressen och preferenser.

Dagens datum: ${new Date().toISOString().split('T')[0]}
Projekt: ${input.projectTitle}
Beskrivning: ${input.projectDescription || 'Ingen beskrivning'}
AI-beskrivning av uppgiften: ${input.aiDescription || 'Ingen'}
Projektets deadline: ${input.deadline}
Uppladdade filer: ${input.fileNames.length > 0 ? input.fileNames.join(', ') : 'Inga'}

Medlemmar:
${membersInfo}

VIKTIGT: 
- FÖRST: Bedöm om beskrivningen/AI-beskrivningen innehåller tillräckligt meningsfull information för att skapa uppgifter. Om texten är nonsens, slumpmässiga tecken, eller helt otydlig — svara ENBART med texten INSUFFICIENT (inget annat).
- Om informationen ÄR tillräcklig (även om den är kort men begriplig): skapa uppgifter som vanligt.
- Tilldela uppgifter baserat på varje medlems styrkor och preferenser.
- Alla uppgifters deadlines MÅSTE vara mellan dagens datum och projektets deadline. Sprid ut dem jämnt över den tillgängliga tiden.

Om beskrivningen är tillräcklig, svara ENBART med en JSON-array (ingen markdown, inga kodblock) med objekt som har följande struktur:
{
  "title": "Uppgiftens titel",
  "description": "Kort beskrivning av vad som ska göras",
  "assignedTo": ["uid1", "uid2"],
  "deadline": "YYYY-MM-DD",
  "priority": "high" | "medium" | "low"
}

assignedTo är en ARRAY med ett eller flera uid:s. Tilldela en person om uppgiften är enkel, eller 2-3 personer om den kräver samarbete (t.ex. research + skrivande, eller presentation som kräver flera). Basera valet på kompletterande styrkor.
Skapa så många uppgifter som behövs baserat på projektets komplexitet och storlek — varken för få eller för många. Var realistisk med prioritet — max 1-2 uppgifter ska ha "high", de flesta ska vara "medium" eller "low". VARJE medlem MÅSTE tilldelas minst en uppgift. Svara på svenska.`;

  const result = await model.generateContent(prompt);
  const response = result.response;
  const text = response.text().trim();

  // Kolla om AI:n bedömde beskrivningen som otillräcklig
  if (text === 'INSUFFICIENT' || text.includes('INSUFFICIENT')) {
    throw new Error('INSUFFICIENT_DESCRIPTION');
  }

  // Parse JSON - hantera om AI:n råkar wrappa i kodblock
  let jsonText = text;
  if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  const tasks: Omit<AITask, 'id' | 'completed'>[] = JSON.parse(jsonText);

  return tasks.map((task, index) => ({
    ...task,
    id: `task_${Date.now()}_${index}`,
    completed: false,
    // Säkerställ att assignedTo alltid är en array
    assignedTo: Array.isArray(task.assignedTo) ? task.assignedTo : task.assignedTo ? [task.assignedTo] : [],
  }));
}
