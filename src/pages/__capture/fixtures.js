// Capture-only fixtures: real rows from the question bank, no student data.
// Used by src/pages/__capture/CapturePage.jsx, which is compiled only in a capture build.

export const QUESTIONS = {
  "written": {
    "id": "a9f25953-871a-439b-8b36-8b7102a039f1",
    "board": "cambridge_0610",
    "paper": "paper_3",
    "format": "written",
    "source_code": "0610_m22_32_q2_c",
    "stem": "Reproduction is one of the characteristics of living things.<br>State two other characteristics.",
    "stem_image_urls": [],
    "mark_scheme": "movement; respiration; sensitivity; growth; excretion; nutrition",
    "mark_scheme_points": [
      "movement",
      "respiration",
      "sensitivity",
      "growth",
      "excretion",
      "nutrition"
    ],
    "max_marks": 2
  },
  "mcq": {
    "id": "39e91a15-9448-4832-b3e7-eacb9aded29f",
    "board": "cambridge_0610",
    "paper": "paper_2",
    "format": "mcq",
    "source_code": "0610_w24_22_q3",
    "stem": "The diagram shows a tree leaf. Use the key to identify the tree species to which the leaf belongs.",
    "stem_image_urls": [
      "https://hdqjfbxbahudfostaxfq.supabase.co/storage/v1/object/public/question-images/cambridge_0610/0610_w24_22_q3_fig1.webp",
      "https://hdqjfbxbahudfostaxfq.supabase.co/storage/v1/object/public/question-images/cambridge_0610/0610_w24_22_q3_fig2.webp"
    ],
    "options": [
      {
        "key": "A",
        "text": "A"
      },
      {
        "key": "B",
        "text": "B"
      },
      {
        "key": "C",
        "text": "C"
      },
      {
        "key": "D",
        "text": "D"
      }
    ],
    "correct_option": "D",
    "mark_scheme_points": [],
    "max_marks": 1
  },
  "tick": {
    "id": "171e240c-e3ba-4979-8818-1b4898544ca1",
    "board": "cambridge_0610",
    "paper": "paper_3",
    "format": "tick_table",
    "source_code": "0610_s19_31_q2a",
    "stem": "Table 2.1 shows the names of three groups of arthropods and some of their characteristics.\nPlace ticks (✓) in the boxes to show the characteristics present in each group.\nTable 2.1 characteristic arthropod group arachnids<br>crustaceans<br>myriapods<br>four pairs of legs<br>one pair of antennae<br>body divided into two main parts",
    "stem_image_urls": [],
    "options": {
      "note": "one mark for each correct row (three marks), not one per tick.",
      "rows": [
        {
          "text": "four pairs of legs",
          "correct": [
            0
          ]
        },
        {
          "text": "one pair of antennae",
          "correct": [
            2
          ]
        },
        {
          "text": "body divided into two main parts",
          "correct": [
            0
          ]
        }
      ],
      "columns": [
        "arachnids",
        "crustaceans",
        "myriapods"
      ],
      "maxTicks": 3,
      "scoringMode": "per_row",
      "statementHeader": "characteristic"
    },
    "mark_scheme": "arthropod group characteristic arachnids      crustaceans      myriapods four pairs legs         3 one pair 3 antennae two main body",
    "mark_scheme_points": [
      "arthropod group",
      "characteristic",
      "arachnids crustaceans myriapods",
      "four pairs legs 3",
      "one pair",
      "3",
      "antennae",
      "two main body"
    ],
    "max_marks": 3
  },
  "match": {
    "id": "7c5c0132-fc17-4e78-9427-484133a37ea9",
    "board": "cambridge_0610",
    "paper": "paper_3",
    "format": "matching",
    "source_code": "0610_m16_32_q1_all",
    "stem": "The boxes on the left contain the names of characteristics of living organisms. The boxes on the right contain the definitions of these characteristics. Draw one straight line to link the characteristic with its correct definition. An example has been done for you.",
    "stem_image_urls": [],
    "options": {
      "left": [
        "sensitivity",
        "respiration",
        "nutrition",
        "excretion",
        "movement",
        "reproduction",
        "growth"
      ],
      "type": "matching",
      "right": [
        "chemical reactions in cells that break down nutrient molecules and release energy",
        "the ability to detect and respond to changes in the environment",
        "taking in of materials for energy, growth and development",
        "an action by an organism causing a change of position or place",
        "removal from organisms of toxic materials and substances in excess of requirements",
        "a permanent increase in size",
        "the processes that make more of the same kind of organism"
      ],
      "correct": {
        "0": 1,
        "1": 0,
        "2": 2,
        "3": 4,
        "4": 3,
        "5": 6,
        "6": 5
      },
      "leftHeader": "characteristic",
      "rightHeader": "definition"
    },
    "mark_scheme": "(1) respiration linked to chemical reactions that break down nutrient molecules and release energy <br> (2) nutrition linked to taking in of materials for energy, growth and development <br> (3) excretion linked to removal of toxic materials and substances in excess of requirements <br> (4) movement linked to an action causing a change of position or place <br> (5) reproduction or growth linked to its correct definition (6 correct links = 5 marks)",
    "mark_scheme_points": [
      "respiration linked to chemical reactions that break down nutrient molecules and release energy",
      "nutrition linked to taking in of materials for energy, growth and development",
      "excretion linked to removal of toxic materials and substances in excess of requirements",
      "movement linked to an action causing a change of position or place",
      "reproduction or growth linked to its correct definition (6 correct links = 5 marks)"
    ],
    "max_marks": 5
  },
  "cells": {
    "id": "6292dc75-1354-44d4-9a85-2373451cf531",
    "board": "cambridge_0610",
    "paper": "paper_3",
    "format": "complete_table",
    "source_code": "0610_s21_31_q1",
    "stem": "Fig. 1.1 is a dichotomous key. It can be used to identify different types of tree by using their leaves.\nFig. 1.2 shows leaves from six different trees.\nUse the key in Fig. 1.1 to identify the six different types of tree.\nWrite the name of each tree on the lines in Fig. 1.2.",
    "stem_image_urls": [
      "https://hdqjfbxbahudfostaxfq.supabase.co/storage/v1/object/public/question-images/cambridge_0610/CH01/0610_s21_31_q1_fig1.webp",
      "https://hdqjfbxbahudfostaxfq.supabase.co/storage/v1/object/public/question-images/cambridge_0610/CH01/0610_s21_31_q1_fig2.webp"
    ],
    "options": {
      "note": "leaves are numbered in reading order, top row left to right then bottom row left to right. Tiered marking: 6 correct = 5 marks; 4 or 5 correct = 4; 3 = 3; 2 = 2; 1 = 1. The scheme requires the names in this order.",
      "rows": [
        {
          "id": "row_0",
          "cells": [
            {
              "id": "row_0_c0",
              "kind": "given",
              "text": "leaf 1"
            },
            {
              "id": "row_0_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Ilex"
              ]
            }
          ]
        },
        {
          "id": "row_1",
          "cells": [
            {
              "id": "row_1_c0",
              "kind": "given",
              "text": "leaf 2"
            },
            {
              "id": "row_1_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Quercus"
              ]
            }
          ]
        },
        {
          "id": "row_2",
          "cells": [
            {
              "id": "row_2_c0",
              "kind": "given",
              "text": "leaf 3"
            },
            {
              "id": "row_2_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Syringa"
              ]
            }
          ]
        },
        {
          "id": "row_3",
          "cells": [
            {
              "id": "row_3_c0",
              "kind": "given",
              "text": "leaf 4"
            },
            {
              "id": "row_3_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Sorbus"
              ]
            }
          ]
        },
        {
          "id": "row_4",
          "cells": [
            {
              "id": "row_4_c0",
              "kind": "given",
              "text": "leaf 5"
            },
            {
              "id": "row_4_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Aesculus"
              ]
            }
          ]
        },
        {
          "id": "row_5",
          "cells": [
            {
              "id": "row_5_c0",
              "kind": "given",
              "text": "leaf 6"
            },
            {
              "id": "row_5_c1",
              "kind": "short",
              "marks": 1,
              "accepted": [
                "Plumeria"
              ]
            }
          ]
        }
      ],
      "columns": [
        "leaf in Fig. 1.2",
        "name of tree"
      ],
      "choiceBank": [],
      "thresholds": [
        {
          "min": 6,
          "marks": 5
        },
        {
          "min": 4,
          "marks": 4
        },
        {
          "min": 3,
          "marks": 3
        },
        {
          "min": 2,
          "marks": 2
        },
        {
          "min": 1,
          "marks": 1
        }
      ],
      "sourceTableImage": null
    },
    "mark_scheme": "Ilex; Quercus; Syringa; Sorbus; Aesculus; Plumeria",
    "mark_scheme_points": [],
    "max_marks": 5
  }
};
