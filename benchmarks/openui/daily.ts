// Frozen before generation. Only prompt is sent to the provider.
// Each topic has a prose question, a single-purpose widget and a two-part request.
export const modes = ["markdown", "ui", "mixed"] as const;
export type Mode = (typeof modes)[number];
export const daily = [
  [
    "lunch",
    "markdown",
    "What’s the difference between brunch and lunch? Give me a quick explanation I can send to a friend.",
    "Distinguish the combined or late-morning meal from the midday meal.",
  ],
  [
    "lunch",
    "ui",
    "Can you give our team a quick lunch poll for Friday? We need to pick one of tacos, sushi or pizza.",
    "Three selectable lunch choices with the Friday context.",
  ],
  [
    "lunch",
    "mixed",
    "We have 20 minutes for lunch and the queue is long. Tell me why ordering ahead could help, then give us a quick vote between tacos, sushi and pizza.",
    "Explain the benefit of preordering and offer three selectable choices.",
  ],
  [
    "newsletter",
    "markdown",
    "Write a warm, two-sentence welcome message for people who just joined my neighborhood gardening newsletter.",
    "Two welcoming sentences about the gardening newsletter.",
  ],
  [
    "newsletter",
    "ui",
    "I need a small signup form for my gardening newsletter. People should enter their first name and email and hit Subscribe.",
    "Name and email fields plus a subscribe action.",
  ],
  [
    "newsletter",
    "mixed",
    "Tell me in a sentence why a weekly gardening email is useful for beginners, then let me sign up with my first name and email.",
    "A beginner benefit and a signup form with both fields and a submit action.",
  ],
  [
    "sales",
    "markdown",
    "Monday I sold 12 cups of tea and Tuesday I sold 18. What was the percentage increase? Show the calculation briefly.",
    "The increase is 50 percent with the difference divided by the initial value.",
  ],
  [
    "sales",
    "ui",
    "Make a simple bar chart of cups of tea sold this week: Mon 12, Tue 18, Wed 15, Thu 20, Fri 25.",
    "Bar chart with all five day and value pairs in order.",
  ],
  [
    "sales",
    "mixed",
    "Tea sales were Mon 12, Tue 18, Wed 15, Thu 20, Fri 25 cups. Show a bar chart and then explain in one sentence where sales dipped and how much they dropped.",
    "Five correct bars plus a sentence about the three-cup Tuesday-to-Wednesday drop.",
  ],
  [
    "packing",
    "markdown",
    "I’m packing for a weekend trip. In a few words, what’s the difference between a carry-on and a checked bag?",
    "Explain cabin versus checked luggage.",
  ],
  [
    "packing",
    "ui",
    "Give me a packing checklist I can tick off as I go: passport, charger, toothbrush and umbrella.",
    "Four individually checkable packing items.",
  ],
  [
    "packing",
    "mixed",
    "I'm packing for a rainy weekend with one small bag. Give me two space-saving tips and then a checklist I can tick off for raincoat, socks, charger and toothbrush.",
    "Two space-saving tips and all four items with individual checkboxes.",
  ],
  [
    "training",
    "markdown",
    "Why is it helpful to space out study sessions? Explain it in plain language in two short sentences.",
    "Explain the benefit of spacing study across time in two sentences.",
  ],
  [
    "training",
    "ui",
    "I’ve finished 6 of my 10 Spanish lessons. Show me a progress bar and a button to continue learning.",
    "A 60 percent progress bar and a continue action.",
  ],
  [
    "training",
    "mixed",
    "I’ve finished 6 of 10 Spanish lessons. Show my progress with a bar and a continue button, then suggest a short plan to finish the remaining lessons over the next two days.",
    "60 percent progress, a continue action and a two-day plan covering the remaining four lessons.",
  ],
] as const;
export const dailyBriefs = daily.map(([topic, expected, prompt, rubric]) => ({
  name: topic + "-" + expected,
  axis: "daily",
  band: expected,
  reqs: 1,
  prompt,
  rubric,
}));
