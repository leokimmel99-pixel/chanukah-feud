// Leo's questions go here, in round order: round 1 plays the first question, round 2 the second, and so on.
// A game that runs past the end of the list starts over at the first. While main is empty the game stays on the title screen.
// Format: { q: question, a: [[answer on the board, points, [other ways people say it]], ...] }
// The board shows the top 8. Plurals, other endings, "um" and "I think it's" are handled in game.js.
// A "~" marks a name: only names also match close spellings ("Moishe", "Bubby"), so ordinary words don't flip the wrong answer.
// When what a player says fits two answers, the longest matching "other way" wins (a tie goes to the higher answer),
// so phrases that mix two answers ("Tante arguing") are listed whole under the answer they mean.
window.BANK = {
  main: [
    // Round 1. Leo gave the answers in order but no points; these points are made up.
    {
      q: 'Most common things to happen at our family dinners, events and simchas?',
      a: [
        ['Michael talking politics', 35, ['~michael', 'politics', 'political', 'politician', 'election', 'government',
          'about politics', 'over politics', 'debating politics', 'politics argument',
          'michael argument', 'michael debating', 'michael fighting']],
        ['Moshe getting into an argument', 25, ['~moshe', '~moishe', 'moisha', 'moses', 'mosha', 'mosh', 'moshay', 'moe shay', 'mo shay', 'argument', 'arguing', 'argue', 'argued',
          'fight', 'fighting', 'fought', 'disagreement', 'moshe debate', 'moshe debating']],
        ['Tante having an halachic debate', 20, ['~tante', '~tanta', 'dante', 'aunt', 'auntie', '~halachic', '~halacha', '~halakha', 'halakhic',
          'jewish law', 'torah', 'talmud', 'gemara', 'religion', 'religious', 'debate', 'debating',
          'tante arguing', 'tante argue', 'tante argument', 'tante fight', 'tante fighting',
          'about halacha', 'over halacha', 'halachic argument', 'halacha argument', 'arguing halacha',
          'about torah', 'about religion', 'religious argument']],
        ['Leora not being there', 12, ['~leora', '~liora', 'laura', 'lara', 'lior', 'not being there', 'not there', 'never there',
          'not here', 'isnt there', 'wasnt there', 'missing', 'absent', 'no show', 'not showing up', 'never shows up', 'doesnt show up', 'not coming', 'never comes',
          'doesnt come']],
        ['Bubbie having a new sheitel', 8, ['~bubbie', '~bubbe', 'bubby', 'bubba', 'bobby', 'boobie', 'booby', '~sheitel', '~shaitel', 'shaytel', 'shytel', 'shy tell', 'shtetl', 'wig']],
      ],
    },
    // Round 2. Points made up again; Leo will decide them later.
    {
      // No bare "family" on answer 1: the question says "our family", so a player repeating it ("our family loves the money") would flip answer 1.
      q: 'Name a reason people in our family love Chanukah.',
      a: [
        ["Coming to Bubbie's house for the great time and great food", 40, ['~bubbie', '~bubbe', 'bubby', 'bubba', 'bobby', 'boobie', 'booby',
          'grandmas house', 'visiting grandma', 'food', 'great food', 'good food', 'eating', 'dinner', 'meal', 'cooking',
          '~latkes', 'donuts', 'doughnuts', '~sufganiyot', 'great time', 'good time', 'fun', 'having fun', 'party',
          'family time', 'time with family', 'being with family', 'seeing family', 'seeing everyone', 'cousins',
          'family together', 'family gathering', 'gathering', 'together', 'being together', 'getting together', 'togetherness']],
        ['Presents', 30, ['presence', 'gifts', 'toys', 'gifts from bubbie', 'bubbies gifts', 'toys from bubbie']],
        ['$36', 18, ['36 dollars', 'thirty six', 'money', 'cash', 'dollars', 'bucks', '~gelt', 'guilt', 'geld', 'chai', 'double chai', 'check',
          'money from bubbie', 'bubbies money', 'gives money', 'gives us money', 'giving money', 'getting money',
          '36 from bubbie', 'bubbies 36', '36 bubbie', 'gelt from bubbie', 'bubbies gelt', 'cash from bubbie', 'bubbies cash',
          'check from bubbie', 'bubbies check']],
        ['Watching at least 3 people go crazy over the minor inconvenience', 12, ['crazy', 'craziness', 'go crazy', 'going crazy', 'goes crazy', 'went crazy',
          'going nuts', 'go nuts', 'insane', 'insanity', '~mishegas', 'meshugas', 'drama', 'dramatic', 'family drama', 'crazy family', 'chaos', 'chaotic',
          'freaking out', 'freak out', 'flipping out', 'flip out', 'losing it', 'lose it', 'losing their minds', 'meltdown', 'tantrum',
          'overreacting', 'overreact', 'fighting', 'fight', 'arguing', 'argument', 'yelling', 'yell', 'screaming', 'scream', 'getting mad', 'angry',
          'kvetching', 'complaining', 'complain', 'stress', 'minor inconvenience', 'inconvenience', 'inconvenient',
          'little things', 'small things', 'small stuff', 'little stuff', 'over nothing']],
      ],
    },
    // Round 3. Points made up again. Right after the question the host calls "Kids round!" in big words and a deeper voice.
    {
      q: 'Pieces of Chanukah?',
      shout: 'Kids round!',
      a: [
        ['Menorah', 28, ['~menorah', 'candle holder', 'candelabra', 'chanukiah', 'hanukkiah']],
        ['Dreidel', 20, ['~dreidel', 'dradle', '~sevivon', 'spinning top']],
        ['Presents', 14, ['presence', 'gifts']],
        ['Latkes', 11, ['~latkes', 'potato pancakes', 'pancakes']],
        ['Donuts', 9, ['doughnuts', 'jelly', '~sufganiyot', '~sufganiyah']],
        ['Candles', 8, ['menorah candles', 'lights', '~shamash', '~shammes']],
        ['Gelt', 6, ['~gelt', 'guilt', 'geld', 'chocolate coins', 'coins', 'money', 'chocolate']],
        ['Olive oil', 4, ['oil', 'olive']],
      ],
    },
    // Round 4. Points made up again.
    {
      q: 'Most unfiltered things in our family?',
      a: [
        ['Moshe', 60, ['~moshe', '~moishe', 'moisha', 'moses', 'mosha', 'mosh', 'moshay', 'moe shay', 'mo shay']],
        ['Joking with or about Bubbie', 40, ['joking', 'joke', 'jokes', 'joking around', 'joking with bubbie', 'joking about bubbie', 'bubbie jokes',
          'teasing', 'teasing bubbie', 'making fun', 'making fun of bubbie', 'roasting', 'roasting bubbie', 'kidding']],
      ],
    },
    // Round 5 (plays at x3). Points made up again.
    {
      // "Chanukah" is in answers 1 and 4, so it only counts with "party" or "story" after it.
      q: "What are questions you thought would be in the game but weren't?",
      a: [
        ['Why is Leo/Hudes so much better at making the Chanukah party?', 35, ['~leo', '~hudes', 'chanukah party', 'hanukkah party', 'hanukah party',
          'party', 'better at making', 'much better']],
        ['Explain Bubbie in one word', 25, ['~bubbie', '~bubbe', 'bubby', 'bubba', 'bobby', 'boobie', 'booby', 'grandma', 'one word']],
        ["Why are Yanks and Budhi's hands always dirty?", 20, ['~yanks', 'yankees', '~budhi', 'buddy', 'dirty', 'dirty hands', 'hands',
          'filthy', 'messy', 'muddy']],
        ['People in the Chanukah story', 12, ['chanukah story', 'hanukkah story', 'hanukah story', 'story', 'characters',
          '~maccabees', 'judah', '~antiochus', 'greeks', '~mattathias']],
        ['Best thing to have with your latkes', 8, ['~latkes', 'potato pancakes', 'applesauce', 'apple sauce', 'sour cream', 'toppings', 'best thing']],
      ],
    },
  ],

  // Speed round: short questions, read fast. Skipped while this is empty.
  bonus: [],
};
