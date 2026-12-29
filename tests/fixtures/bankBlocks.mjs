// Five real bank blocks, read off the printed question papers and keyed from that session's own
// Cambridge mark scheme. Nothing here is inferred from chemistry: each key is the line the mark
// scheme prints for that part.
//
// Two things the real papers force, and the fixture keeps rather than smooths over:
//   * 0620/41 O/N 21 1(a)(v) prints "zinc or copper" — two accepted answers for one mark, which is
//     why the row carries `accepted[]` and not a single correct_option.
//   * 0620/41 M/J 22 1(c) asks for two products of fermentation and is worth 2 marks, so it is not a
//     bank part at all: the format is one mark per part, and that part is left out.

export const BLOCKS = [
  {
    id: "0620_41_mj23_q1",
    paper: "0620/41",
    session: "May/June 2023",
    header: "Some symbol equations and word equations, A to J, are shown.",
    keyLabel: "letter",
    bank: [
      { key: "A", text: "Fe3+ + 3OH– → Fe(OH)3" },
      { key: "B", text: "H+ + OH– → H2O" },
      { key: "C", text: "ethane + chlorine → chloroethane + hydrogen chloride" },
      { key: "D", text: "C12H26 → C8H18 + C4H8" },
      { key: "E", text: "ethene + steam → ethanol" },
      { key: "F", text: "chlorine + aqueous potassium iodide → iodine + aqueous potassium chloride" },
      { key: "G", text: "C6H12O6 → 2C2H5OH + 2CO2" },
      { key: "H", text: "ethanoic acid + ethanol → ethyl ethanoate + water" },
      { key: "I", text: "calcium carbonate → calcium oxide + carbon dioxide" },
      { key: "J", text: "6CO2 + 6H2O → C6H12O6 + 6O2" },
    ],
    parts: [
      { part: "(a)", text: "a neutralisation reaction", key: "B" },
      { part: "(b)", text: "a precipitation reaction", key: "A" },
      { part: "(c)", text: "the formation of an ester", key: "H" },
      { part: "(d)", text: "photosynthesis", key: "J" },
      { part: "(e)", text: "fermentation", key: "G" },
      { part: "(f)", text: "cracking", key: "D" },
    ],
  },
  {
    id: "0620_41_mj23_q2",
    paper: "0620/41",
    session: "May/June 2023",
    header: "The symbols of the elements in Period 2 of the Periodic Table are shown. Li Be B C N O F Ne",
    keyLabel: "symbol",
    bank: [
      { key: "1", text: "Li", label: "Li" },
      { key: "2", text: "Be", label: "Be" },
      { key: "3", text: "B", label: "B" },
      { key: "4", text: "C", label: "C" },
      { key: "5", text: "N", label: "N" },
      { key: "6", text: "O", label: "O" },
      { key: "7", text: "F", label: "F" },
      { key: "8", text: "Ne", label: "Ne" },
    ],
    parts: [
      { part: "(i)", text: "makes up approximately 78% of clean, dry air", key: "5" },
      { part: "(ii)", text: "contains atoms with only three electrons in the outer shell", key: "3" },
      { part: "(iii)", text: "contains atoms with only nine protons", key: "7" },
      { part: "(iv)", text: "exists as graphite", key: "4" },
      { part: "(v)", text: "is an alkali metal", key: "1" },
      { part: "(vi)", text: "only has an oxidation number of zero", key: "8" },
    ],
  },
  {
    id: "0620_41_on23_q1",
    paper: "0620/41",
    session: "Oct/Nov 2023",
    header: "A list of gases is shown.",
    keyLabel: "name",
    bank: [
      { key: "1", text: "ammonia", label: "ammonia" },
      { key: "2", text: "carbon dioxide", label: "carbon dioxide" },
      { key: "3", text: "carbon monoxide", label: "carbon monoxide" },
      { key: "4", text: "ethene", label: "ethene" },
      { key: "5", text: "fluorine", label: "fluorine" },
      { key: "6", text: "oxygen", label: "oxygen" },
      { key: "7", text: "sulfur dioxide", label: "sulfur dioxide" },
      { key: "8", text: "xenon", label: "xenon" },
    ],
    // Keys read from 0620/41 O/N 2023 mark scheme, question 1.
    parts: [
      { part: "(a)", text: "causes acid rain", key: "7" },
      { part: "(b)", text: "forms an alkaline solution when dissolved in water", key: "1" },
      { part: "(c)", text: "is inert", key: "8" },
      { part: "(d)", text: "is a product of photosynthesis", key: "6" },
      { part: "(e)", text: "can form a polymer", key: "4" },
      { part: "(f)", text: "is produced in the test for nitrate ions", key: "1" },
    ],
  },
  {
    id: "0620_41_on21_q1a",
    paper: "0620/41",
    session: "Oct/Nov 2021",
    header:
      "Some elements are shown in the order they appear in the reactivity series. The most reactive element is at the top.",
    keyLabel: "name",
    bank: [
      { key: "1", text: "sodium", label: "sodium" },
      { key: "2", text: "calcium", label: "calcium" },
      { key: "3", text: "magnesium", label: "magnesium" },
      { key: "4", text: "aluminium", label: "aluminium" },
      { key: "5", text: "zinc", label: "zinc" },
      { key: "6", text: "iron", label: "iron" },
      { key: "7", text: "hydrogen", label: "hydrogen" },
      { key: "8", text: "copper", label: "copper" },
    ],
    // 1(a)(v) is the mark scheme's "zinc or copper": two accepted answers for one mark.
    parts: [
      { part: "(i)", text: "a non-metal", key: "7" },
      { part: "(ii)", text: "a metal which is stored under oil", key: "1" },
      { part: "(iii)", text: "the main component of steel", key: "6" },
      { part: "(iv)", text: "a metal with three electrons in the outer shell of its atoms", key: "4" },
      { part: "(v)", text: "a metal found in brass", key: "5", accepted: ["5", "8"] },
      { part: "(vi)", text: "a metal that forms chlorides of the type XCl2 and XCl3", key: "6" },
    ],
  },
  {
    id: "0620_41_mj22_q1",
    paper: "0620/41",
    session: "May/June 2022",
    header: "A list of substances is shown.",
    keyLabel: "name",
    bank: [
      { key: "1", text: "aluminium oxide", label: "aluminium oxide" },
      { key: "2", text: "carbon dioxide", label: "carbon dioxide" },
      { key: "3", text: "chlorine", label: "chlorine" },
      { key: "4", text: "diamond", label: "diamond" },
      { key: "5", text: "ethanol", label: "ethanol" },
      { key: "6", text: "glucose", label: "glucose" },
      { key: "7", text: "iron(III) oxide", label: "iron(III) oxide" },
      { key: "8", text: "limestone", label: "limestone" },
      { key: "9", text: "nitrogen", label: "nitrogen" },
      { key: "10", text: "oxygen", label: "oxygen" },
    ],
    // Part (c) — "are two products of fermentation", worth 2 marks — is not here on purpose: a bank
    // part is one mark, and a two-mark part is a written answer.
    parts: [
      { part: "(a)", text: "is a reactant in photosynthesis", key: "2" },
      { part: "(b)", text: "is the main constituent of bauxite", key: "1" },
      { part: "(d)", text: "is used as a fuel", key: "5" },
      { part: "(e)", text: "is a gas used to convert iron into steel", key: "10" },
      { part: "(f)", text: "is a greenhouse gas", key: "2" },
      { part: "(g)", text: "is a gas that is approximately 78% of clean, dry air", key: "9" },
      { part: "(h)", text: "is a form of carbon", key: "4" },
    ],
  },
];

export function rowFor(block, part) {
  return {
    id: `${block.id}_${part.part}`,
    max_marks: 1,
    correct_option: part.key,
    options: {
      type: "bank_selection",
      keyLabel: block.keyLabel,
      bankHeader: block.header,
      bank: block.bank,
      allowReuse: true,
      shuffle: false,
      ...(part.accepted ? { accepted: part.accepted } : {}),
    },
  };
}
