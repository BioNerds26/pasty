// Three real bank blocks, read off the printed papers. Every key here is one I can defend from the
// paper itself: the list is printed, and the answer is the item the statement describes.
//
// 0620/41 Oct/Nov 2023 question 1(f) ("produced in the test for nitrate ions") is left out on
// purpose: the answer is ammonia, but I have not seen that session's mark scheme, and a fixture is
// not the place to guess a key.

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
    parts: [
      { part: "(a)", text: "causes acid rain", key: "7" },
      { part: "(b)", text: "forms an alkaline solution when dissolved in water", key: "1" },
      { part: "(c)", text: "is inert", key: "8" },
      { part: "(d)", text: "is a product of photosynthesis", key: "6" },
      { part: "(e)", text: "can form a polymer", key: "4" },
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
    },
  };
}
