/**
 * Clickable DEMO MODE scenarios (testing fallback — never presented as live voice).
 * All expected values are derived strictly from data/notice.json.
 */

export function buildDemoScenarios(notice, language = 'mr') {
  const amount = notice.facts.amount.value;
  const formattedAmount = amount.toLocaleString('en-IN');
  const day = notice.facts.deadline.day;
  const monthName = notice.facts.deadline.monthName;

  // Transposed wrong amount (e.g. 1280 -> 1820) and wrong date (day + 5)
  const wrongAmount = (amount + 540).toLocaleString('en-IN');
  const wrongDay = day + 5;

  if (language === 'hi') {
    return [
      {
        id: 'correct',
        title: 'Scenario A — सब सही (All Correct)',
        description: 'सही काम, सही राशि और सही तारीख',
        utterance: `मुझे ${day} ${monthName} तक ${formattedAmount} रुपये बिजली का बिल भरना है।`
      },
      {
        id: 'partial',
        title: 'Scenario B — अधूरा उत्तर (Partial)',
        description: 'काम सही, तारीख अस्पष्ट ("next week"), राशि बाकी',
        utterance: 'बिजली का बिल भरना है, next week.'
      },
      {
        id: 'incorrect',
        title: 'Scenario C — गलत राशि और तारीख (Incorrect)',
        description: `गलत राशि (₹${wrongAmount}) और गलत तारीख (${wrongDay} ${monthName})`,
        utterance: `मुझे ${wrongAmount} रुपये ${wrongDay} ${monthName} तक बिल भरना है।`
      }
    ];
  }

  return [
    {
      id: 'correct',
      title: 'Scenario A — सर्व बरोबर (All Correct)',
      description: 'बरोबर कृती, अचूक रक्कम आणि अचूक तारीख',
      utterance: `Mala ${day} ${monthName} paryant ${formattedAmount} rupaye bill bharaycha aahe.`
    },
    {
      id: 'partial',
      title: 'Scenario B — अर्धवट उत्तर (Partial)',
      description: 'कृती बरोबर, तारीख अस्पष्ट ("next week"), रक्कम बाकी',
      utterance: 'Bill bharaycha aahe, next week.'
    },
    {
      id: 'incorrect',
      title: 'Scenario C — चुकीची रक्कम व तारीख (Incorrect)',
      description: `चुकीची रक्कम (₹${wrongAmount}) आणि चुकीची तारीख (${wrongDay} ${monthName})`,
      utterance: `Mala ${wrongAmount} rupaye ${wrongDay} ${monthName} paryant bharaycha aahe.`
    }
  ];
}
