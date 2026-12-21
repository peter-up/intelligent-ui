// One-turn tasks, authored before generation. Send only the prompt.
// Evaluate the rendered result without requiring a particular serialization.
export const bands = ["prose", "lists", "tables", "widgets"] as const;
export type Band = (typeof bands)[number];
const cases: [Band, string, string, string][] = [
  [
    "prose",
    "parcel",
    "Write a short message to Kim. Her parcel is at reception in Building C and she can collect it until 6 pm today.",
    "Address Kim and preserve the parcel location, building, time and day.",
  ],
  [
    "prose",
    "discount",
    "A backpack normally costs $80. It is 25% off today. Tell me what I save and what I pay, with a quick calculation.",
    "Show $20 saved and $60 payable with correct arithmetic.",
  ],
  [
    "prose",
    "shift",
    "Write a team update. The team sync has moved from Tuesday at 10 am to Thursday at 2 pm. We will still meet in the Cedar room.",
    "Identify old and new meeting times accurately and keep Cedar.",
  ],
  [
    "prose",
    "definition",
    "Explain the difference between a browser tab and a bookmark to someone new to the internet. Give one example.",
    "Distinguish an open page from a saved link and give a relevant example.",
  ],
  [
    "prose",
    "split",
    "Three friends shared a $54 dinner and added a $9 tip. Show the total and how much each person owes if they split it equally.",
    "State $63 and $21 each for three people.",
  ],
  [
    "lists",
    "agenda",
    "Make a short agenda for a workshop that starts at 9 am. Allow 10 minutes for introductions, 30 minutes for practice and 15 minutes for questions. Include the end time.",
    "Three ordered activities with correct durations or intervals and a 9:55 am finish.",
  ],
  [
    "lists",
    "groceries",
    "Sort my grocery list by aisle using Produce, Dairy and Bakery. I need bread, pears, yogurt, rolls, milk and carrots.",
    "Group all six items correctly under the three requested aisles.",
  ],
  [
    "lists",
    "instructions",
    "Turn these notes into numbered steps for a visitor, in order. Enter through the blue gate, sign the log, get a badge, then go to studio 4.",
    "Four numbered steps in order, preserving the blue gate, log, badge and studio 4.",
  ],
  [
    "lists",
    "handoff",
    "Summarize today's handoff under Done and Next. We sent invoices and restocked paper. Tomorrow Alex will check bookings and Pat will call the supplier.",
    "Two named sections with both completed tasks and both assigned next steps.",
  ],
  [
    "lists",
    "packing",
    "Make two short lists for a day trip. Put a map, water and sunscreen under Bring, and a laptop and a suitcase under Leave at home.",
    "Group all five items under the correct headings.",
  ],
  [
    "tables",
    "plans",
    "Give me a simple comparison table of these plans with monthly price and storage. Basic is $5 for 10 GB, Plus is $12 for 50 GB and Pro is $20 for 120 GB.",
    "A readable table matching each plan to price and storage.",
  ],
  [
    "tables",
    "shifts",
    "Make a small staff rota table with columns for day, opener and closer. Monday is Mia then Leo, Tuesday is Ava then Jon, Wednesday is Leo then Ava.",
    "A table with the three days and correct opener and closer pairs.",
  ],
  [
    "tables",
    "bookings",
    "Put these reservations into a table by arrival time. Hall B at 3 pm for 6 guests, Hall A at 11 am for 4 guests, Hall C at 1 pm for 8 guests.",
    "Rows sorted A, C, B with correct times and party sizes.",
  ],
  [
    "tables",
    "bill",
    "Show my supplies in a table with item, quantity and line total. I bought 3 pens at $2 each, 2 pads at $5 each and 1 folder at $4. Include the grand total.",
    "A table with quantities 3, 2, 1, line totals $6, $10, $4 and grand total $20.",
  ],
  [
    "tables",
    "route",
    "Show a side-by-side table of my two commuting options. Bus takes 35 minutes and costs $3, train takes 20 minutes and costs $6. Below it, tell me how many minutes the train saves.",
    "A readable table with both times and fares, followed by a 15-minute saving.",
  ],
  [
    "widgets",
    "poll",
    "Make a single-choice poll for our next club meeting. We can pick chess, trivia or karaoke.",
    "Three working mutually exclusive choices for chess, trivia and karaoke.",
  ],
  [
    "widgets",
    "tasks",
    "Give me a checklist I can tick off as I leave the house. Include keys, wallet, headphones and glasses.",
    "Four independently toggleable controls with the requested labels.",
  ],
  [
    "widgets",
    "progress",
    "I have finished 7 of my 10 lessons. Show a progress bar and a Continue button.",
    "A 70% progress bar and an enabled Continue control that emits a local click.",
  ],
  [
    "widgets",
    "bars",
    "Make a bar chart of books borrowed by branch. North 14, West 9, East 22, South 17.",
    "A rendered bar chart with all four branch and count pairs.",
  ],
  [
    "widgets",
    "trend",
    "Show a line chart of the weekly orders and say which week peaked. Week one 24, Week two 31, Week three 28, Week four 35.",
    "A rendered line with all four ordered values and a correct week four peak.",
  ],
];
export const everydayBriefs = cases.map(([band, name, prompt, rubric]) => ({
  band,
  name,
  prompt,
  rubric,
  reqs: 1,
  axis: "everyday",
}));
