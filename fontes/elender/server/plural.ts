
const InvariantWords = new Set([
  'muito',
  'pouco',
  'mais',
  'menos',
  'bastante',
  'quase',
  'demais',
  'bem',
  'deveras',
]);

export default function pluralize(word: string): string {
  if (!word) {
    return word;
  }
  const lowerWord = word.toLocaleLowerCase('pt-BR');
  if (InvariantWords.has(lowerWord)) {
    return lowerWord;
  }
  if (lowerWord.endsWith('ão')) {
    return pluralizeAo(lowerWord);
  }
  if (lowerWord.endsWith('l')) {
    return pluralizeL(lowerWord);
  }
  if (lowerWord.endsWith('m')) {
    return pluralizeM(lowerWord);
  }
  if (lowerWord.endsWith('n')) {
    return pluralizeN(lowerWord);
  }
  if (lowerWord.endsWith('r')) {
    return pluralizeR(lowerWord);
  }
  if (lowerWord.endsWith('s')) {
    return pluralizeS(lowerWord);
  }
  if (lowerWord.endsWith('x')) {
    return pluralizeX(lowerWord);
  }
  if (lowerWord.endsWith('z')) {
    return pluralizeZ(lowerWord);
  }
  return lowerWord + 's'; // pai -> pais
}

function pluralizeAo(word: string): string {
  switch (word) {
   
    case 'alemão':
    case 'capitão':
    case 'pão':
      {
        return word.slice(0, -1) + 'es';
      }
    case 'anão':
    case 'charlatão': /* O plural de charlatão pode ser charlatães ou charlatões. Estas duas formas estão corretas, mas a palavra charlatões é a mais usada pelos falantes.*/
    case 'estação':
    case 'guardião':
    case 'leão':
    case 'limão':
    case 'opinião':
    case 'questão':
    case 'verão':
    case 'vulcão':
      {
        return word.slice(0, -2) + 'ões';
      }
  }
  const subtext = word.slice(0, -2);
  /*
    case 'bênção':
    case 'cidadão':
    case 'corrimão':
    case 'cristão':
    case 'irmão':
    case 'mão':
    case 'órgão':
    case 'sótão':
    case 'refrão':
      {
        return word + 's';
      }
  */
  if (hasAccentedVowel(subtext)) { /* contempla  os casos acima, bem como ancião, vilão que tem 2 plurais possíveis */
    return word + 's';
  }
  return word.slice(0, -2) + 'ões';
}

function hasAccentedVowel(word: string): boolean {
  for (let i = word.length - 1; i >= 0; i--) {
    const char = word[i];
    if ('áéíóúâêôãõà'.includes(char)) {
      return true;
    }
  }
  return false;
}

function pluralizeL(word: string): string {
  if (word === 'mal') {
    return 'males';
  }
  if (word === 'pixel') {
    return 'pixels';
  }
  if (word.endsWith('al')) { // já contempla 'aval'
    return word.slice(0, -1) + 'is';
  }
  if (word.endsWith('el')) {
    const subtext = word.slice(0, -2);
    if (hasAccentedVowel(subtext)) {
      return word.slice(0, -1) + 'is';
    }
    return word.slice(0, -2) + 'éis';  // contempla o plural de mel, papel, anel
  }
  if (word.endsWith('il')) {
    const subtext = word.slice(0, -2);
    if (hasAccentedVowel(subtext)) { // exemplo: fóssil -> fósseis. projétil -> projéteis, réptil -> répteis
      return word.slice(0, -2) + 'eis';
    }
    return word.slice(0, -1) + 's'; // exemplo: barril -> barris. fuzil -> fuzis. funil -> funis
  }
  if (word.endsWith('ol')) {
    const subtext = word.slice(0, -2);
    if (hasAccentedVowel(subtext)) {
      return word.slice(0, -1) + 'is'; // exemplo: álcool -> álcoois
    }
    return word.slice(0, -2) + 'óis'; // exemplo: farol -> faróis
  }
  if (word.endsWith('ul')) {
    if (word === 'cônsul') { // plural de consul
      return 'cônsules';
    }
    return word.slice(0, -1) + 'is'; // azul -> azuis
  }
  return word + 's';
}
function pluralizeM(word: string): string {
  return word.slice(0, -1) + 'ns'; // já contempla  o plural de 'item', 'homem', 'jovem', 'álbum' etc
}

function pluralizeN(word: string): string {
  switch (word) {
    case 'espécimen': {
      return 'espécimes';
    }
    case 'hífen': {
      return 'hífenes';
    }
    case 'abdômen': {
      return 'abdômenes';
    }
  }
  return word + 'es';
}


function pluralizeR(word: string): string {
  switch (word) {
    case 'caráter': {
      return 'caracteres';
    }
    case 'júnior': {
      return 'juniores';
    }
    case 'sênior': {
      return 'seniores';
    }
    case 'fecho-éclair': {
      return 'fechos-éclair';
    }
    case 'ecler': {
      return word;
    }
  }
  return word + 'es';
}

function pluralizeS(word: string): string {
  if (
    word === 'ônibus' ||
    word === 'vírus' ||
    word === 'ânus' ||
    word === 'cais' ||
    word === 'arrais' ||
    word === 'atlas' ||
    word === 'lápis' ||
    word === 'ônus'
  ) {
    return word;
  }
  if (
    word.endsWith('as') ||
    word.endsWith('es') ||
    word.endsWith('os')
  ) {
    return word + 'es';
  }
  if (word.endsWith('ás') ||
    word.endsWith('âs')) {
    return word.slice(0, -2) + 'ases';
  }
  if (word.endsWith('és') ||
    word.endsWith('ês')) {
    return word.slice(0, -2) + 'eses';
  }
  if (word.endsWith('ís')) {
    return pluralizeIS(word);    
  }
  if (word.endsWith('ós') ||
    word.endsWith('ôs')) {
    return word.slice(0, -2) + 'oses';
  }
  if (word.endsWith('ús')) {
    return word.slice(0, -2) + 'uses';
  }
  return word + 'es'; 
}

function pluralizeIS(word: string): string {
  if (word == 'lápis' || word ==  'íris' ||  word == 'oásis') {
    return word;
  }
  if(hasAccentedVowel(word)){
    return word.slice(0, -2) + 'es'; // país -> países
  }
  return word + 'es'; //

}

function pluralizeX(word: string): string {
  if (word === 'px') {
    return 'pxs';
  }
  if (word === 'fax') {
    return 'faxes';
  }
  if (word === 'córtex') {
    return 'córtices';
  }
  if (word === 'cérvix') {
    return 'cérvices';
  }
  return word;
}


function pluralizeZ(word: string): string {
  if (word === 'juiz') {
    return 'juízes'; // recebe o acento por conta do hiato
  }
  if (word === 'raiz') {
    return 'raízes'; // recebe o acento por conta do hiato
  }
  return word + 'es'; // atriz, nariz, giz, perdiz, chafaris, cicatriz
}
