export interface SampleBookData {
  /** Key of the drawing in SampleCovers, also used in the address: /sample/<cover>. */
  cover: string;
  title: string;
  about: string;
  description: string;
  inside: string[];
}

/** Not listings: they have no price and cannot be bought. They fill the row until there are enough real products. */
export const SAMPLES: SampleBookData[] = [
  {
    cover: "computer",
    title: "Computer Maintenance",
    about: "Clean, repair and speed up a PC",
    description: "A practical guide for people who want to look after their own computer and fix common problems at home.",
    inside: ["Cleaning the inside safely", "Finding out why a PC is slow", "Changing memory and storage", "Backing up files before a repair"],
  },
  {
    cover: "grade12",
    title: "Grade 12 Exam Papers",
    about: "Practice papers with answers",
    description: "Practice papers for students getting ready for their Grade 12 exams, with an answer for every question.",
    inside: ["Practice papers by subject", "Answers with short explanations", "How to plan your time in the exam", "A study plan for the last weeks"],
  },
  {
    cover: "photography",
    title: "Photography",
    about: "Light, lens and composition",
    description: "A beginner's guide to taking better pictures, with a phone or with a camera.",
    inside: ["Using natural light", "Choosing a lens", "Placing people and objects in the picture", "Simple editing"],
  },
  {
    cover: "history",
    title: "A History of Ethiopia",
    about: "From Aksum to today",
    description: "An easy to read journey through Ethiopian history, from the kingdom of Aksum to the present.",
    inside: ["The kingdom of Aksum", "Lalibela and its churches", "Gondar and its castles", "The battle of Adwa and after"],
  },
  {
    cover: "economics",
    title: "Economics Made Clear",
    about: "Supply, demand and daily life",
    description: "The main ideas of economics in plain words, explained with examples from the market and from home.",
    inside: ["Why prices go up and down", "Supply and demand", "Saving, lending and interest", "What inflation means for you"],
  },
  {
    cover: "stories",
    title: "Bedtime Stories for Kids",
    about: "Short tales to read together",
    description: "Short, calm stories for parents to read with young children before they sleep.",
    inside: ["Stories of about five minutes", "A picture for each story", "A small lesson at the end", "Questions to talk about together"],
  },
  {
    cover: "grade10",
    title: "Grade 10 Exam Papers",
    about: "Practice papers with answers",
    description: "Practice papers for Grade 10 students, with an answer for every question.",
    inside: ["Practice papers by subject", "Answers with short explanations", "Common mistakes to avoid", "Revision checklists"],
  },
];

const ROW_LENGTH = 8;

/** Samples that fill a row of books after its real products. */
export function samplesToFill(realCount: number, without?: string): SampleBookData[] {
  return SAMPLES.filter((sample) => sample.cover !== without).slice(0, Math.max(0, ROW_LENGTH - realCount));
}
