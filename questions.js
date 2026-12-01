// Leo's questions go here, in round order: round 1 plays the first question, round 2 the second, and so on.
// A game that runs past the end of the list starts over at the first. While main is empty the game stays on the title screen.
// Format: { q: question, a: [[answer on the board, points, [other ways people say it]], ...] }
// The board shows the top 8. Plurals, "um", "I think it's" and close spellings are handled in game.js.
// When what a player says fits two answers, the longest matching "other way" wins (a tie goes to the higher answer),
// so phrases that mix two answers ("Tante arguing") are listed whole under the answer they mean.
window.BANK = {
  main: [
    // Round 1. Leo gave the answers in order but no points; these points are made up.
    {
      q: 'Most common things to happen at our family dinners, events and simchas?',
      a: [
        ['Michael talking politics', 35, ['michael', 'politics', 'political', 'politician', 'election', 'government',
          'about politics', 'over politics', 'debating politics', 'politics argument',
          'michael argument', 'michael debating', 'michael fighting']],
        ['Moshe getting into an argument', 25, ['moshe', 'moishe', 'moisha', 'moses', 'argument', 'arguing', 'argue', 'argued',
          'fight', 'fighting', 'fought', 'disagreement', 'moshe debate', 'moshe debating']],
        ['Tante having an halachic debate', 20, ['tante', 'tanta', 'dante', 'aunt', 'auntie', 'halachic', 'halacha', 'halakha', 'halakhic',
          'jewish law', 'torah', 'talmud', 'gemara', 'religion', 'religious', 'debate', 'debating',
          'tante arguing', 'tante argue', 'tante argument', 'tante fight', 'tante fighting',
          'about halacha', 'over halacha', 'halachic argument', 'halacha argument', 'arguing halacha',
          'about torah', 'about religion', 'religious argument']],
        ['Leora not being there', 12, ['leora', 'liora', 'laura', 'lior', 'not being there', 'not there', 'never there',
          'not here', 'isnt there', 'wasnt there', 'missing', 'absent', 'no show', 'not showing up', 'never shows up', 'doesnt show up', 'not coming', 'never comes',
          'doesnt come']],
        ['Bubbie having a new sheitel', 8, ['bubbie', 'bubbe', 'bobby', 'sheitel', 'shaitel', 'shaytel', 'wig']],
      ],
    },
  ],

  // Speed round: short questions, read fast. Skipped while this is empty.
  bonus: [],
};
