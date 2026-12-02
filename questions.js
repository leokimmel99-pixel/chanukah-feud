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
      q: 'One word to describe Bubbie?',
      a: [
        ['Loving/caring', 35, ['loving', 'caring', 'love', 'loves', 'lovely', 'lovable', 'care', 'cares', 'kind', 'kindness', 'sweet', 'warm',
          'affectionate', 'nurturing', 'giving', 'compassionate',
          'sweetheart', 'kindhearted', 'warmhearted', 'gentle', 'tender']],
        ['Slow', 25, ['slow', 'slowly', 'slower', 'slowest', 'slowness', 'slowpoke', 'sluggish', 'takes forever', 'takes her time']],
        ['Fragile', 20, ['fragile', 'fragility', 'frail', 'delicate', 'breakable', 'weak', 'week', 'weakness', 'feeble', 'brittle']],
        ['Forgetful', 12, ['forgetful', 'forgetfulness', 'forgets', 'forget', 'forgetting', 'forgot', 'memory', 'absent minded', 'senile']],
        ['Unbalanced', 8, ['unbalanced', 'unbalance', 'imbalanced', 'imbalance', 'not balanced', 'off balance', 'balance', 'unsteady', 'unstable', 'wobbly', 'wobble', 'shaky', 'clumsy',
          'falls over', 'falls down', 'falling over', 'falling down', 'always falling']],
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
      q: "Explain Bubbie's cooking in as few words as possible.",
      a: [
        ['50/50', 35, ['fifty fifty', '50 50', 'half and half', 'hit or miss', 'hit and miss', 'so so', 'sometimes good sometimes bad', 'sometimes good']],
        ['Likes to experiment', 25, ['experiment', 'experiments', 'experimenting', 'experimental', 'tries new things', 'trying new things', 'creative']],
        ['Different every time', 20, ['different every time', 'different each time', 'different', 'never the same', 'always different',
          'changes every time', 'inconsistent', 'unpredictable', 'random']],
        ['Interesting', 12, ['interesting', 'unique', 'unusual', 'weird', 'strange', 'odd']],
        ['Lacks sugar and seasoning', 8, ['lacks sugar', 'lacks seasoning', 'no sugar', 'no seasoning', 'not enough sugar', 'not enough seasoning',
          'needs sugar', 'needs seasoning', 'needs salt', 'no salt', 'bland', 'no flavor', 'no taste', 'tasteless', 'unseasoned', 'not sweet', 'flavorless']],
      ],
    },
  ],

  // Speed round: short questions, read fast. Skipped while this is empty.
  bonus: [],
};
