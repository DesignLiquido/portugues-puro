import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Binario, OperadorAritmetico } from "../construtos/binario";
import { ChamadaDecisor } from "../construtos/chamada-decisor";
import { Condicao, OperadorCondicao } from "../construtos/condicao";
import { Construto } from "../construtos/construto";
import { QuantidadeComUnidade } from "../construtos/quantidade-com-unidade";
import { FracaoLiteral } from "../construtos/fracao-literal";
import { TalComo } from "../construtos/tal-como";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Unario } from "../construtos/unario";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Chamada } from "../declaracoes/chamada";
import { CandidatoChamada } from "../interfaces/candidato-chamada";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Converta } from "../declaracoes/converta";
import { Declaracao } from "../declaracoes/declaracao";
import { Diga } from "../declaracoes/diga";
import { Escreva } from "../declaracoes/escreva";
import { Estrutura } from "../declaracoes/estrutura";
import { CampoEstrutura } from "../interfaces/campo-estrutura";
import { OperacaoAritmetica } from "../declaracoes/operacao-aritmetica";
import { DefinicaoRotina, UnidadeCabecalho } from "../declaracoes/rotina";
import { Cabecalho } from "../interfaces/cabecalho";
import { ParametroRotina } from "../interfaces/parametro-rotina";
import { Se } from "../declaracoes/se";
import { Simbolo } from "../simbolo";
import { CatalogoRotinas } from "./catalogo-rotinas";
import { ErroAvaliadorSintatico } from "./erro-avaliador-sintatico";

import tiposDeSimbolos from "../tipos-de-simbolos";
import { distintivos, pluraisDoTipo } from "../interpretador/registro-tipos";
import { Acrescente, Anteponha, Classifique, Crie, Insira, Obtenha, Remova, Subdivida } from "../declaracoes/listas";
import { Esvazie } from "../declaracoes/esvazie";
import { Encontre } from "../declaracoes/encontre";
import { AltereLetras } from "../declaracoes/altere-letras";
import { Substitua } from "../declaracoes/substitua";
import { Apare } from "../declaracoes/apare";
import { RemovaAspas } from "../declaracoes/remova-aspas";
import { Cite } from "../declaracoes/cite";
import { Processe } from "../declaracoes/processe";
import { Decodifique } from "../declaracoes/decodifique";
import { Global } from "../declaracoes/global";
import { Limpe } from "../declaracoes/limpe";
import { Destrua } from "../declaracoes/destrua";
import { Permute } from "../declaracoes/permute";
import { Preserve } from "../declaracoes/preserve";

/**
 * Contrações que indicam posse: "a largura DESTA caixa".
 * "do", "da", "de" não estão aqui porque fazem parte de nomes compostos,
 * como em "cursor da coluna" ou "caixa de texto".
 */
const possessivos = ['desta', 'deste', 'destas', 'destes', 'dessa', 'desse', 'dessas', 'desses'];

/**
 * O ponteiro nulo do original, que vale um valor inexistente: "usando nil", "usando nulo",
 * "Atribua inexistente ao tipo atual". Em condições, "for inexistente" continua sendo um teste.
 * As formas são as do compilador original ("algum ponteiro literal").
 */
const literaisNulos = ['nil', 'nulo', 'nula', 'nulos', 'nulas', 'inexistente', 'inexistentes', 'zerado'];

/**
 * Possessivos com artigo indefinido: "o número Y DUM par de números" é o número Y de um par de números
 * novo, como "um par de números" introduz um conceito novo. O valor é o artigo que o dono recebe.
 */
const possessivosIndefinidos: { [contracao: string]: string } = { dum: 'um', duma: 'uma', duns: 'uns', dumas: 'umas' };

const artigosEPronomes = [
    tiposDeSimbolos.ARTIGOS_DEFINIDOS,
    tiposDeSimbolos.ARTIGOS_INDEFINIDOS,
    tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA
];

/** Símbolos que podem iniciar um valor: "e" antes deles separa dois valores ou dois campos. */
/** Palavras que introduzem o conceito que recebe o resultado de "Processe" / "Chame a função ...". */
const palavrasDeDevolucao = ['retornando', 'recebendo', 'obtendo', 'solicitando'];

const iniciosDeValor = [
    ...artigosEPronomes,
    tiposDeSimbolos.NÚMERO,
    tiposDeSimbolos.TEXTO,
    tiposDeSimbolos.HEXADECIMAL,
    tiposDeSimbolos.LÓGICOS,
    tiposDeSimbolos.SUBTRAÇÃO
];

/** Operadores aritméticos de uma palavra. "dividido por" é tratado à parte. */
const operadoresDeUmaPalavra: { [lexema: string]: OperadorAritmetico } = {
    mais: 'mais',
    menos: 'menos',
    vezes: 'vezes',
};

/**
 * Palavras que introduzem a concatenação de textos, seguidas de "com" ou "de":
 * "o nome JUNTO COM o sobrenome", "\"Olá, \" SEGUIDO DE o nome".
 */
const operadoresDeConcatenacao = ['junto', 'juntamente', 'seguido', 'seguida', 'acompanhado', 'acompanhada'];

/**
 * Contrações de "de" com artigo que servem de artigo à referência seguinte,
 * depois de um operador de concatenação ("seguido DO nome", "junto DA cidade")
 * ou de "antes" ("antes DO segundo vértice").
 */
const contracoesDeDeComArtigo = ['do', 'da', 'dos', 'das', 'dum', 'duma'];

/** Declarações permitidas no corpo de um "Se". */
const declaracoesPermitidasEmCondicao = [
    tiposDeSimbolos.ADICIONE,
    tiposDeSimbolos.ATRIBUA,
    tiposDeSimbolos.DIVIDA,
    tiposDeSimbolos.MULTIPLIQUE,
    tiposDeSimbolos.SUBTRAIA,
    tiposDeSimbolos.CONVERTA,
    tiposDeSimbolos.ESCREVA,
    tiposDeSimbolos.PARE,
    tiposDeSimbolos.REITERE,
    tiposDeSimbolos.RETORNE,
    tiposDeSimbolos.DIGA,
    tiposDeSimbolos.IDENTIFICADOR // Chamadas de rotinas.
];

/** Verbos de condições sobre textos e listas, que não são verbos de ligação: "Se a string começa com "x"". */
const verbosComCom: { [lexema: string]: 'comeca' | 'termina' } = {
    'começa': 'comeca', 'começar': 'comeca', 'começam': 'comeca', 'começarem': 'comeca',
    'termina': 'termina', 'terminar': 'termina', 'terminam': 'termina', 'terminarem': 'termina',
};
const verbosDeConter = ['contém', 'contiver', 'contêm', 'contiverem'];

/** Qualificadores que fazem uma condição comparar textos ignorando acentos, como na biblioteca original. */
const qualificadoresSemAcentos = ['comparação de caracteres acentuados', 'comparacao de caracteres acentuados'];

/** Operadores de condição que comparam valores e, portanto, aceitam "(comparação de caracteres acentuados)". */
const operadoresComparativos: OperadorCondicao[] = [
    'igual', 'diferente', 'menor', 'maior', 'menorOuIgual', 'maiorOuIgual', 'entre', 'comeca', 'termina', 'contem', 'contido',
];

/** Verbos que protegem um parâmetro de rotina, como no compilador original. */
const verbosDeProtecao = ['preserve', 'isole', 'conserve'];

/** Verbos da biblioteca original que convertem letras: "Uppercase a string.", "Capitalize a string." */
const verbosDeLetras: { [verbo: string]: { caixa: 'maiúsculas' | 'minúsculas', apenasPrimeiraLetra: boolean } } = {
    'uppercase': { caixa: 'maiúsculas', apenasPrimeiraLetra: false },
    'lowercase': { caixa: 'minúsculas', apenasPrimeiraLetra: false },
    'capitalize': { caixa: 'maiúsculas', apenasPrimeiraLetra: true },
};

/** Verbos de frases como "Coloque a string em maiúsculas." e "Mude a string para minúsculas." */
const verbosComEm = ['coloque', 'deixe', 'ponha'];

/**
 * As frases de "Remova" que aparam textos, como na biblioteca original.
 * `quantidade`: um número fixo de caracteres, 'usando' (lido após o texto) ou ausente (caracteres ignoráveis).
 * `caractere`: um caractere a remover do final, se o texto terminar com ele.
 */
const frasesDeAparar: { palavras: string[], lado: 'início' | 'final', quantidade?: number | 'usando', caractere?: string }[] = [
    { palavras: ['o', 'primeiro', 'caractere'], lado: 'início', quantidade: 1 },
    { palavras: ['o', 'último', 'caractere'], lado: 'final', quantidade: 1 },
    { palavras: ['os', 'dois', 'primeiros', 'caracteres'], lado: 'início', quantidade: 2 },
    { palavras: ['os', 'dois', 'últimos', 'caracteres'], lado: 'final', quantidade: 2 },
    { palavras: ['os', 'caracteres', 'iniciais'], lado: 'início', quantidade: 'usando' },
    { palavras: ['os', 'bytes', 'iniciais'], lado: 'início', quantidade: 'usando' },
    { palavras: ['os', 'caracteres', 'finais'], lado: 'final', quantidade: 'usando' },
    { palavras: ['os', 'bytes', 'finais'], lado: 'final', quantidade: 'usando' },
    { palavras: ['os', 'caracteres', 'ignoráveis', 'no', 'início'], lado: 'início' },
    { palavras: ['os', 'caracteres', 'ignoráveis', 'no', 'final'], lado: 'final' },
    { palavras: ['inicial', 'noise'], lado: 'início' },
    { palavras: ['ruído', 'inicial'], lado: 'início' },
    { palavras: ['o', 'ruído', 'inicial'], lado: 'início' },
    { palavras: ['algum', 'caractere', 'ignorável', 'final'], lado: 'final' },
    { palavras: ['alguma', 'barra', 'invertida', 'final'], lado: 'final', caractere: '\\' },
    { palavras: ['alguma', 'quebra', 'de', 'linha', 'final'], lado: 'final', caractere: '\n' },
    { palavras: ['algum', 'retorno', 'de', 'carro', 'final'], lado: 'final', caractere: '\r' },
];
const verbosComPara = ['altere', 'mude', 'modifique'];

/** Tipos primitivos, conhecidos antes de qualquer definição. */
const tiposPrimitivos = ['número', 'byte', 'string', 'texto', 'caractere', 'sinalizador', 'estrutura'];

/** Palavras de ordem, que fazem parte do nome de um campo: "um próximo nó", "um último vértice". */
const palavrasDeOrdem = ['próximo', 'próxima', 'primeiro', 'primeira', 'último', 'última', 'anterior', 'precedente', 'seguinte'];

/** Palavras que iniciam um cabeçalho de rotina, antes de "para que se". */
const iniciosDeCabecalho = ['rotina', 'função', 'procedimento'];

/**
 * Contrações e as palavras que elas juntam. Em chamadas, "dessa segunda caixa"
 * corresponde a "de uma segunda caixa" no cabeçalho, e "ao número" a "para um número".
 *
 * Como no compilador original, "do", "da", "dos" e "das" não são decompostas: fazem parte
 * de nomes de tipos e variáveis, como "casa do joão" e "botão do mouse". Para passar um argumento,
 * a chamada usa "de o" ou "desse": "Calcule o fatorial desse número".
 */
const contracoes: { [contracao: string]: [string, string] } = {
    ao: ['a', 'o'], 'à': ['a', 'a'], aos: ['a', 'os'], 'às': ['a', 'as'],
    no: ['em', 'o'], na: ['em', 'a'], nos: ['em', 'os'], nas: ['em', 'as'],
    pelo: ['por', 'o'], pela: ['por', 'a'], pelos: ['por', 'os'], pelas: ['por', 'as'],
    dum: ['de', 'um'], duma: ['de', 'uma'], num: ['em', 'um'], numa: ['em', 'uma'],

    // "o x DESSA caixa" corresponde a "o x DE uma caixa" no cabeçalho.
    desta: ['de', 'esta'], deste: ['de', 'este'], destas: ['de', 'estas'], destes: ['de', 'estes'],
    dessa: ['de', 'essa'], desse: ['de', 'esse'], dessas: ['de', 'essas'], desses: ['de', 'esses'],
    nesta: ['em', 'esta'], neste: ['em', 'este'], nestas: ['em', 'estas'], nestes: ['em', 'estes'],
    nessa: ['em', 'essa'], nesse: ['em', 'esse'], nessas: ['em', 'essas'], nesses: ['em', 'esses'],
};

/**
 * Formas verbais equivalentes entre cabeçalhos e chamadas, como no compilador original:
 * o cabeçalho diz "uma cor É transparente", e a condição diz "Se a cor ESTIVER transparente".
 * Ser e estar, em todas as formas, valem o mesmo; os demais verbos aceitam o futuro do
 * subjuntivo das condições: "Se EXISTIR algum problema" chama "determine se EXISTE algum problema".
 */
const formasVerbais: { [forma: string]: string } = Object.fromEntries(Object.entries({
    'é': ['é', 'for', 'foi', 'foram', 'forem', 'seja', 'sejam', 'são', 'está', 'estão', 'estiver', 'estiverem', 'estamos'],
    'tem': ['tem', 'têm', 'tiver', 'tiverem'],
    'há': ['há', 'houver'],
    'existe': ['existe', 'existem', 'existir', 'existirem'],
    'começa': ['começa', 'começam', 'começar', 'começarem'],
    'termina': ['termina', 'terminam', 'terminar', 'terminarem'],
    'pode': ['pode', 'podem', 'puder', 'puderem'],
    'possui': ['possui', 'possuem', 'possuir', 'possuírem'],
    'cabe': ['cabe', 'cabem', 'couber', 'couberem'],
    'parece': ['parece', 'parecem', 'parecer', 'parecerem'],
    'deveria': ['deveria', 'deveriam'],
}).flatMap(([canonica, formas]) => formas.map(forma => [forma, canonica])));

/**
 * Palavras que valem outras ao casar chamadas com cabeçalhos. Os artigos definidos se equivalem,
 * porque a biblioteca original às vezes erra o gênero: "Atualize o tela" chama "atualize a tela".
 * "Desaloque" é sinônimo de "destrua", como "aloque" é de "crie".
 *
 * As preposições seguem a tabela do compilador original ("adicione uma unidade semântica ... usando
 * uma string"): "desde", "dado", "com" e "contendo" valem "usando"; "em" vale "para"; "sob" vale "sobre".
 */
const palavrasEquivalentes: { [palavra: string]: string } = {
    a: 'o', os: 'o', as: 'o',
    desaloque: 'destrua', deallocate: 'destrua',
    desde: 'usando', dada: 'usando', dado: 'usando', dadas: 'usando', dados: 'usando',
    com: 'usando', contendo: 'usando', utilizando: 'usando',
    em: 'para',
    sob: 'sobre',
};

/**
 * A forma canônica de uma palavra, para comparar chamadas e cabeçalhos.
 * @param lexema A palavra, em minúsculas.
 * @returns A forma verbal canônica ("for" -> "é"), a palavra equivalente ("a" -> "o") ou a própria palavra.
 */
function normalizarPalavra(lexema: string): string {
    return formasVerbais[lexema] ?? palavrasEquivalentes[lexema] ?? lexema;
}

/** Palavras de cabeçalho que "nada" nega: "algo" e, na biblioteca original, "something". */
const palavrasDeAlgo = ['algo', 'something'];

/** A palavra e as palavras equivalentes a ela: "é" -> "é", "for", "estiver"...; "usando" -> "com", "desde"... */
function formasEquivalentes(lexema: string): string[] {
    const canonica = normalizarPalavra(lexema);
    return [lexema, canonica, ...[...Object.keys(formasVerbais), ...Object.keys(palavrasEquivalentes)]
        .filter(forma => normalizarPalavra(forma) === canonica)];
}

/** "para o" pode ser escrito "ao", então "para" no cabeçalho aceita a preposição "a" das contrações. */
function preposicoesEquivalentes(doCabecalho: string, daContracao: string): boolean {
    return normalizarPalavra(doCabecalho) === normalizarPalavra(daContracao) || (doCabecalho === 'para' && daContracao === 'a');
}

export class AvaliadorSintatico {
    simbolos: Simbolo[];
    erros: ErroAvaliadorSintatico[];

    atual: number;
    /** O tipo do símbolo que encerrou a última declaração: PONTO ou PONTO_E_VÍRGULA. */
    private ultimoTerminador: string | undefined;
    /** Os nomes das variáveis globais já declaradas, que não podem ser declaradas de novo. */
    private globaisDeclaradas = new Map<string, number>();
    /** Cabeçalhos de todas as rotinas do programa, coletados antes da análise. */
    private cabecalhos: Cabecalho[] = [];
    /** Catálogo indexado de rotinas e assinaturas coletadas na primeira passagem. */
    private catalogoRotinas = new CatalogoRotinas(normalizarPalavra);
    /** Rotinas pelo índice do símbolo em que começam. */
    private rotinasPorInicio: Map<number, DefinicaoRotina> = new Map();
    /** A rotina cujo corpo está sendo analisado, se houver. */
    private rotinaAtual: DefinicaoRotina | null = null;
    /**
     * A rotina principal, "Rotina para que se execute o programa:", se o programa tiver uma.
     * Com ela, os corpos das rotinas seguem as regras do compilador original: terminam no próximo
     * cabeçalho, definição de tipo ou variável global, e não no fim da indentação.
     */
    private rotinaPrincipal: DefinicaoRotina | null = null;
    /**
     * Palavras que encerram nomes enquanto um argumento de chamada é lido.
     * Em "Pinte a espiral regressivamente.", com o cabeçalho
     * "pinte uma espiral regressivamente", o nome do argumento é só "espiral".
     */
    private palavrasDeParada: Set<string> = new Set();
    /** Nomes de tipos primitivos e definidos pelo programa, coletados antes da análise. */
    private tiposConhecidos: Set<string> = new Set();
    /** Os nomes dos tipos e as suas formas plurais, que podem servir de unidade de medida após um número: "2 quadrados". */
    private formasDeUnidades: Set<string> = new Set();
    /**
     * Nomes de variáveis globais com palavras da linguagem ou sinais, coletados antes da análise,
     * em minúsculas, os mais longos primeiro: "símbolo menor do que", "sinal de / milheiro".
     */
    private nomesGlobaisEspeciais: string[][] = [];
    /** Em modo de recuperação, uma falha não interrompe a análise: o avaliador pula até a próxima linha sem indentação. */
    private recuperarErros = false;
    /** Falhas capturadas em modo de recuperação, uma por declaração de alto nível. */
    private falhas: ErroAvaliadorSintatico[] = [];
    /** Inícios de cabeçalhos que não puderam ser lidos em modo de recuperação. */
    private cabecalhosInvalidos: Set<number> = new Set();

    constructor() {
        this.erros = [];
        this.simbolos = [];
        this.atual = 0;
    }

    private erro(simbolo: Simbolo | undefined, mensagemDeErro: string): ErroAvaliadorSintatico {
        const excecao = new ErroAvaliadorSintatico(simbolo, mensagemDeErro);
        this.erros.push(excecao);
        return excecao;
    }

    private simboloAtual(): Simbolo | undefined {
        return this.simbolos[this.atual];
    }

    /**
     * O símbolo atual, quando o código não pode terminar aqui.
     * @returns O símbolo atual.
     * @throws Um erro de "fim inesperado" se não houver mais símbolos.
     */
    private simboloObrigatorio(): Simbolo {
        const simbolo = this.simbolos[this.atual];
        if (!simbolo) throw this.erro(this.simbolos[this.simbolos.length - 1], 'Fim inesperado do código.');
        return simbolo;
    }

    /**
     * A linha do símbolo atual ou, no fim do código, a do último símbolo.
     * @returns O número da linha, a partir de 1, ou 0 num código vazio.
     */
    private linhaAtual(): number {
        return (this.simbolos[this.atual] ?? this.simbolos[this.simbolos.length - 1])?.linha ?? 0;
    }

    private simboloSeguinte(): Simbolo | undefined {
        return this.simbolos[this.atual + 1];
    }

    private verificarTipoSimboloAtual(tipo: string): boolean {
        if (this.atual >= this.simbolos.length) return false; // Se não houver mais símbolos, não haverá como verificar o tipo do símbolo atual
        return this.simbolos[this.atual].tipo === tipo;
    }

    private verificarTipoSimboloAtualEUmDe(tipos: string[]): boolean {
        return tipos.some(tipo => this.verificarTipoSimboloAtual(tipo));
    }

    /**
     * Verifica se o tipo do símbolo atual é igual a algum dos tipos passados como argumento.
     * Se for, avança o ponteiro de leitura.
     * @param argumentos Os tipos de símbolos aceitos.
     * @returns Verdadeiro se o símbolo atual for de algum dos tipos.
     */
    private verificarSeSimboloAtualEIgualA(...argumentos: string[]): boolean {
        for (let i = 0; i < argumentos.length; i++) {
            const tipoAtual = argumentos[i];
            if (this.verificarTipoSimboloAtual(tipoAtual)) {
                this.avancarEDevolverAnterior();
                return true;
            }
        }

        return false;
    }

    /**
     * Avança o ponteiro de leitura e devolve o símbolo anterior.
     * @returns O símbolo em que o ponteiro estava.
     */
    private avancarEDevolverAnterior(): Simbolo {
        if (this.atual < this.simbolos.length) this.atual += 1;
        return this.simbolos[this.atual - 1];
    }

    /**
     * Verifica se o tipo do símbolo atual é igual ao tipo passado como argumento.
     * Se for, avança o ponteiro de leitura; se não for, lança um erro.
     * @param tipo O tipo de símbolo esperado.
     * @param mensagemDeErro A mensagem do erro, se o símbolo atual não for do tipo.
     * @returns O símbolo consumido.
     */
    private consumir(tipo: string, mensagemDeErro: string): Simbolo {
        if (this.verificarTipoSimboloAtual(tipo)) return this.avancarEDevolverAnterior(); // Se for, avança o ponteiro de leitura e devolve o símbolo anterior.
        throw this.erro(this.simboloAtual(), mensagemDeErro); // Se não for, lança uma exceção.
    }

    /**
     * Como `consumir`, mas aceita qualquer um dos tipos passados como argumento.
     * @param tipos Os tipos de símbolos aceitos.
     * @param mensagemDeErro A mensagem do erro, se o símbolo atual não for de nenhum dos tipos.
     * @returns O símbolo consumido.
     */
    private consumirUmDe(tipos: string[], mensagemDeErro: string): Simbolo {
        for (const tipo of tipos) {
            if (this.verificarTipoSimboloAtual(tipo)) return this.avancarEDevolverAnterior();
        }

        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    private lexemaAtual(): string {
        return (this.simboloAtual()?.lexema ?? '').toLowerCase();
    }

    private simboloAtualEPossessivo(): boolean {
        // Numa chamada, o possessivo pode ser palavra fixa do cabeçalho: "obtenha uma caixa DESSAS formas selecionadas".
        return this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) &&
            possessivos.includes(this.lexemaAtual()) && !this.palavrasDeParada.has(this.lexemaAtual());
    }

    private simboloAtualEDenominado(): boolean {
        return this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) &&
            /^(denominad|chamad)[oa]s?$/.test(this.lexemaAtual());
    }

    private simboloAtualECom(): boolean {
        return this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) &&
            this.lexemaAtual() === 'com';
    }

    /**
     * A conjunção "e" separa dois campos de estrutura ou dois valores quando é
     * seguida pelo início de um novo valor: "uma largura e uma altura",
     * "um nome e 8 bytes", "entre o mínimo e o máximo".
     */
    private simboloAtualEConjuncaoSeparadora(): boolean {
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) || this.lexemaAtual() !== 'e') {
            return false;
        }

        const seguinte = this.simboloSeguinte();
        return seguinte !== undefined &&
            (iniciosDeValor.includes(seguinte.tipo) || (seguinte.tipo === tiposDeSimbolos.IDENTIFICADOR && literaisNulos.includes(seguinte.lexema.toLowerCase())));
    }

    /**
     * Verifica se o símbolo atual é um operador aritmético em posição de operador,
     * isto é, seguido de um valor: "o número MAIS 1", "a largura DIVIDIDA POR 2".
     * Assim, "mais", "menos" e "vezes" ainda podem fazer parte de nomes,
     * como em "a quantidade de vezes".
     * @returns O operador e a quantidade de símbolos que ele ocupa, ou `undefined`.
     */
    private operadorAritmeticoAtual(): { operador: OperadorAritmetico, simbolos: number, contraido?: boolean } | undefined {
        // "o tamanho / a altura": a barra entre valores divide.
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.BARRA)) {
            const depoisDaBarra = this.simboloSeguinte();
            return depoisDaBarra !== undefined && iniciosDeValor.includes(depoisDaBarra.tipo) ? { operador: 'dividido por', simbolos: 1 } : undefined;
        }
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) return undefined;

        const lexema = this.lexemaAtual();
        const seguinte = this.simboloSeguinte();

        if (operadoresDeConcatenacao.includes(lexema) && seguinte !== undefined) {
            const preposicao = seguinte.lexema.toLowerCase();
            const depois = this.simbolos[this.atual + 2];
            if (['com', 'de'].includes(preposicao) && depois !== undefined && iniciosDeValor.includes(depois.tipo)) {
                return { operador: 'junto com', simbolos: 2 };
            }
            // A contração faz o papel de artigo da referência seguinte, que começa por um nome.
            if (contracoesDeDeComArtigo.includes(preposicao) && depois?.tipo === tiposDeSimbolos.IDENTIFICADOR) {
                return { operador: 'junto com', simbolos: 1, contraido: true };
            }
        }

        if (lexema in operadoresDeUmaPalavra && seguinte !== undefined && iniciosDeValor.includes(seguinte.tipo)) {
            return { operador: operadoresDeUmaPalavra[lexema], simbolos: 1 };
        }

        if (['dividido', 'dividida', 'divididos', 'divididas'].includes(lexema) && seguinte?.lexema.toLowerCase() === 'por') {
            return { operador: 'dividido por', simbolos: 2 };
        }

        // "dividido pelo denominador": a contração faz o papel de "por" e do artigo da referência seguinte.
        if (['dividido', 'dividida', 'divididos', 'divididas'].includes(lexema) &&
            ['pelo', 'pela', 'pelos', 'pelas'].includes((seguinte?.lexema ?? '').toLowerCase()) &&
            this.simbolos[this.atual + 2]?.tipo === tiposDeSimbolos.IDENTIFICADOR) {
            return { operador: 'dividido por', simbolos: 1, contraido: true };
        }

        return undefined;
    }

    /**
     * "começa com", "termina com" e "contém <valor>" encerram o nome que os antecede:
     * em "Se a string começa com "x"", o nome é "string". Sem "com" ou sem um valor depois,
     * as palavras continuam fazendo parte de nomes.
     */
    private verboDeCondicaoDeTextoAtual(): boolean {
        const lexema = this.lexemaAtual();
        const seguinte = this.simboloSeguinte();
        if (lexema in verbosComCom) return seguinte?.lexema.toLowerCase() === 'com';
        if (verbosDeConter.includes(lexema)) return seguinte !== undefined && iniciosDeValor.includes(seguinte.tipo);
        return false;
    }

    /**
     * Lê um nome composto por uma ou mais palavras: "número", "coordenada X",
     * "cursor da coluna", "caixa de texto".
     * @param pararEmConjuncao Em listas de campos, para a leitura no "e" que antecede o próximo campo.
     */
    private nomeComposto(pararEmConjuncao: boolean = false): Simbolo[] {
        const especial = this.nomeGlobalEspecialAtual();
        if (especial > 0) {
            return Array.from({ length: especial }, () => this.avancarEDevolverAnterior());
        }

        const palavras: Simbolo[] = [];
        // "estrutura" é palavra reservada, mas pode continuar um nome: "um campo de estrutura".
        while (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) ||
            (palavras.length > 0 && this.verificarTipoSimboloAtual(tiposDeSimbolos.ESTRUTURA))) {
            if (pararEmConjuncao && this.simboloAtualEConjuncaoSeparadora()) break;
            if (this.operadorAritmeticoAtual()) break;
            if (palavras.length > 0 && this.verboDeCondicaoDeTextoAtual()) break;
            if (palavras.length > 0 && this.palavrasDeParada.has(this.lexemaAtual())) break;
            if (palavras.length > 0 && this.simboloAtualETalComo()) break;
            palavras.push(this.avancarEDevolverAnterior());
        }

        return palavras;
    }

    /**
     * Quantos símbolos a partir do atual formam o nome de uma variável global com palavras
     * da linguagem ou sinais, como "símbolo menor do que", em que "do que" seria uma comparação.
     * @returns A quantidade de símbolos do nome, ou 0 se nenhum nome especial começar aqui.
     */
    private nomeGlobalEspecialAtual(): number {
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) return 0;
        for (const nome of this.nomesGlobaisEspeciais) {
            if (nome.every((lexema, i) => this.lexemaEm(this.atual + i) === lexema)) return nome.length;
        }
        return 0;
    }

    private nomeCompostoObrigatorio(mensagemDeErro: string, pararEmConjuncao: boolean = false): Simbolo[] {
        const palavras = this.nomeComposto(pararEmConjuncao);
        if (palavras.length === 0) {
            throw this.erro(this.simboloAtual(), mensagemDeErro);
        }

        return palavras;
    }

    private juntarNome(palavras: Simbolo[]): string {
        return palavras.map(p => p.lexema).join(' ').toLowerCase();
    }

    /**
     * Uma referência a um conceito, introduzida por artigo ou pronome:
     * "o número", "uma string denominada nome", "a coordenada X desta caixa".
     */
    private referencia(mensagemDeErro: string, pararEmConjuncao: boolean = false): ReferenciaContexto | AcessoPossessivo {
        const artigo = this.consumirUmDe(artigosEPronomes, mensagemDeErro);
        return this.restoReferencia(artigo, pararEmConjuncao);
    }

    /**
     * O restante de uma referência, depois do artigo (se houver).
     * Possessivos são lidos recursivamente, de forma que
     * "o cursor desta seleção desta caixa" resulta em
     * AcessoPossessivo("cursor", AcessoPossessivo("seleção", ReferenciaContexto("caixa"))).
     */
    private restoReferencia(artigo: Simbolo | null, pararEmConjuncao: boolean = false): ReferenciaContexto | AcessoPossessivo {
        const palavras = this.nomeCompostoObrigatorio(
            artigo ? `Esperado um nome após "${artigo.lexema}".` : `Esperado um nome após possessivo.`,
            pararEmConjuncao
        );
        const linha = palavras[0].linha;

        if (this.simboloAtualEPossessivo()) {
            this.avancarEDevolverAnterior();
            const dono = this.restoReferencia(null, pararEmConjuncao);
            return new AcessoPossessivo(linha, artigo, palavras, dono);
        }

        // "dum" só é possessivo quando não separa dois argumentos de uma chamada, como em
        // "a magnitude DE UM conjunto", em que o cabeçalho espera "de" depois do parâmetro.
        const contracao = this.lexemaAtual();
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && contracao in possessivosIndefinidos && !this.palavrasDeParada.has(contracao)) {
            const simboloContracao = this.avancarEDevolverAnterior();
            const artigoDoDono = new Simbolo(
                tiposDeSimbolos.ARTIGOS_INDEFINIDOS, possessivosIndefinidos[contracao], null, simboloContracao.linha, simboloContracao.coluna
            );
            const dono = this.restoReferencia(artigoDoDono, pararEmConjuncao);
            return new AcessoPossessivo(linha, artigo, palavras, dono);
        }

        if (this.simboloAtualEDenominado()) {
            const simboloDenominado = this.avancarEDevolverAnterior();
            const nome = this.nomeCompostoObrigatorio(`Esperado um nome após "${simboloDenominado.lexema}".`, pararEmConjuncao);
            return new ReferenciaContexto(linha, artigo, nome, this.juntarNome(palavras));
        }

        return new ReferenciaContexto(linha, artigo, palavras);
    }

    /**
     * Declarações terminam com "." ou, dentro do corpo de um "Se", com ";".
     * O tipo do terminador é guardado para que o corpo saiba onde termina.
     */
    private fimDeDeclaracaoAtual(): boolean {
        const simbolo = this.simboloAtual();
        return simbolo === undefined || [tiposDeSimbolos.PONTO, tiposDeSimbolos.PONTO_E_VÍRGULA].includes(simbolo.tipo);
    }

    private consumirFimDeDeclaracao(): Simbolo {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR)) {
            throw this.erro(
                this.simboloAtual(),
                `Nenhuma rotina corresponde a esta frase com o qualificador ${this.simboloObrigatorio().lexema}. ` +
                `Qualificadores só podem aparecer em cabeçalhos de rotinas e nas chamadas a elas.`
            );
        }

        const terminador = this.consumirUmDe(
            [tiposDeSimbolos.PONTO, tiposDeSimbolos.PONTO_E_VÍRGULA],
            "Esperado ponto final para finalizar expressão."
        );
        this.ultimoTerminador = terminador.tipo;
        return terminador;
    }

    /** "sim" e "não" como valores lógicos. */
    private literalLogico(): Literal {
        const simbolo = this.avancarEDevolverAnterior();
        return new Literal(new Simbolo(simbolo.tipo, simbolo.lexema, simbolo.lexema.toLowerCase() === 'sim', simbolo.linha));
    }

    private simboloAtualIniciaValor(): boolean {
        return this.verificarTipoSimboloAtualEUmDe(iniciosDeValor) ||
            (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) && literaisNulos.includes(this.lexemaAtual()));
    }

    /** Se o símbolo atual começa "tal como um <tipo>". */
    private simboloAtualETalComo(): boolean {
        return this.lexemaAtual() === 'tal' && this.lexemaEm(this.atual + 1) === 'como' &&
            this.simbolos[this.atual + 2]?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS;
    }

    /**
     * Um termo, seguido ou não de "tal como um <tipo>": "a caixa arredondada tal como uma caixa".
     */
    private termo(mensagemDeErro: string, pararEmConjuncao: boolean): Construto {
        return this.sufixoTalComo(this.termoSimples(mensagemDeErro, pararEmConjuncao), pararEmConjuncao);
    }

    /**
     * Consome "tal como um <tipo>", se houver, e envolve o valor num {@link TalComo}.
     * @param valor O valor a ser visto como o tipo.
     * @param pararEmConjuncao Se o nome do tipo para numa conjunção separadora.
     * @returns O próprio valor, se não houver "tal como", ou o {@link TalComo}.
     */
    private sufixoTalComo(valor: Construto, pararEmConjuncao: boolean): Construto {
        if (!this.simboloAtualETalComo()) return valor;

        const tal = this.avancarEDevolverAnterior();
        this.avancarEDevolverAnterior();
        const artigo = this.avancarEDevolverAnterior();
        const tipo = this.nomeCompostoObrigatorio(`Esperado um tipo após "${tal.lexema} como ${artigo.lexema}", como em "tal como uma caixa".`, pararEmConjuncao);
        return new TalComo(tal.linha, valor, this.juntarNome(tipo));
    }

    /**
     * Um termo de uma expressão: literal, "sim"/"não", referência ao contexto,
     * ou qualquer um destes precedido do sinal negativo.
     */
    private termoSimples(mensagemDeErro: string, pararEmConjuncao: boolean): Construto {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.SUBTRAÇÃO)) {
            const sinal = this.avancarEDevolverAnterior();
            return new Unario(sinal.linha, this.termo(mensagemDeErro, pararEmConjuncao));
        }

        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.NÚMERO, tiposDeSimbolos.TEXTO, tiposDeSimbolos.HEXADECIMAL])) {
            const simbolo = this.avancarEDevolverAnterior();
            if (simbolo.tipo === tiposDeSimbolos.NÚMERO && this.verificarTipoSimboloAtual(tiposDeSimbolos.BARRA) &&
                this.simboloSeguinte()?.tipo === tiposDeSimbolos.NÚMERO) {
                // Fração literal: "1/32". Com unidade, vale o quociente: "1/2 polegada".
                this.avancarEDevolverAnterior();
                const denominador = this.avancarEDevolverAnterior();
                const fracao = new FracaoLiteral(simbolo.linha, Number(simbolo.literal), Number(denominador.literal));
                const palavrasDaUnidade = this.tamanhoDaUnidadeAtual();
                if (palavrasDaUnidade === 0) return fracao;
                const unidadeDaFracao = this.simbolos.slice(this.atual, this.atual + palavrasDaUnidade).map(s => s.lexema.toLowerCase()).join(' ');
                this.atual += palavrasDaUnidade;
                return new QuantidadeComUnidade(simbolo.linha, fracao, unidadeDaFracao);
            }

            const literal = new Literal(simbolo);
            if (simbolo.tipo !== tiposDeSimbolos.NÚMERO) return literal;
            const palavras = this.tamanhoDaUnidadeAtual();
            if (palavras === 0) return literal;
            const unidade = this.simbolos.slice(this.atual, this.atual + palavras).map(simbolo => simbolo.lexema.toLowerCase()).join(' ');
            this.atual += palavras;
            return new QuantidadeComUnidade(literal.linha, literal, unidade);
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS)) {
            return this.literalLogico();
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) && literaisNulos.includes(this.lexemaAtual())) {
            return new Literal(this.avancarEDevolverAnterior(), null);
        }

        return this.referencia(mensagemDeErro, pararEmConjuncao);
    }

    /**
     * Uma expressão: termos ligados por "mais", "menos", "vezes", "dividido por"
     * e pelos operadores de concatenação ("junto com", "seguido de"...), avaliados da esquerda para a direita, sem precedência, como em Plain English.
     */
    private expressao(mensagemDeErro: string, pararEmConjuncao: boolean = false): Construto {
        return this.continuarExpressao(this.termo(mensagemDeErro, pararEmConjuncao), mensagemDeErro, pararEmConjuncao);
    }

    private continuarExpressao(esquerda: Construto, mensagemDeErro: string, pararEmConjuncao: boolean): Construto {
        let operador = this.operadorAritmeticoAtual();
        while (operador) {
            const simboloOperador = this.simboloObrigatorio();
            this.atual += operador.simbolos;
            const mensagem = `Esperado um valor após "${simboloOperador.lexema}".`;
            const direita = operador.contraido
                ? this.restoReferencia(this.avancarEDevolverAnterior(), pararEmConjuncao)
                : this.termo(mensagem, pararEmConjuncao);
            esquerda = new Binario(simboloOperador.linha, esquerda, operador.operador, direita);
            operador = this.operadorAritmeticoAtual();
        }

        return esquerda;
    }

    /**
     * O destino de "Atribua" e "Adicione", depois de "para" ou de uma contração
     * que equivale a "para" + artigo definido:
     *   para o número   ->  ao número
     *   para a largura  ->  à largura desta caixa
     *   para os twips   ->  aos twips
     * @param mensagemDeErro Usada quando não há "para", "ao" ou "à".
     */
    private destinoAposPara(mensagemDeErro: string): ReferenciaContexto | AcessoPossessivo {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PARA)) {
            const para = this.avancarEDevolverAnterior();
            return this.referencia(`Esperado um artigo após "${para.lexema}", como em "para o número".`);
        }

        // "no", "na": "Atribua inexistente no endereço local desta variável global."
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['ao', 'à', 'aos', 'às', 'no', 'na', 'nos', 'nas'].includes(this.lexemaAtual())) {
            return this.restoReferencia(this.avancarEDevolverAnterior());
        }

        // "a" antes de um artigo é a preposição: "Atribua 2 a uns outros twips.", "Insira a lista a as listas ...".
        if (this.lexemaAtual() === 'a' &&
            [tiposDeSimbolos.ARTIGOS_INDEFINIDOS, tiposDeSimbolos.ARTIGOS_DEFINIDOS].includes(this.simboloSeguinte()?.tipo ?? '')) {
            const preposicao = this.avancarEDevolverAnterior();
            return this.referencia(`Esperado um artigo após "${preposicao.lexema}", como em "a um número".`);
        }

        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    /**
     * O alvo de uma operação aritmética, que precisa ser uma referência a um
     * conceito ou campo: "o contador", "a largura desta caixa".
     */
    private alvoAritmetico(verbo: Simbolo): ReferenciaContexto | AcessoPossessivo {
        return this.referencia(`Esperado o conceito que recebe o resultado de "${verbo.lexema}", como "o contador".`);
    }

    /**
     * Adicione <expressão> para <alvo>.
     * Subtraia <expressão> desde <alvo>.
     * Multiplique <alvo> por <expressão>.
     * Divida <alvo> por <expressão>.
     */
    private declaracaoOperacaoAritmetica(): OperacaoAritmetica {
        const verbo = this.avancarEDevolverAnterior();
        const mensagemOperando = `Esperado um valor após "${verbo.lexema}".`;

        switch (verbo.tipo) {
            case tiposDeSimbolos.ADICIONE: {
                const operando = this.expressao(mensagemOperando);
                const alvo = this.destinoAposPara(
                    `Esperado "para", "ao" ou "à" após o valor em "${verbo.lexema}". Ex.: "Adicione 1 para o contador." ou "Adicione 1 ao contador."`
                );
                this.consumirFimDeDeclaracao();
                return new OperacaoAritmetica(verbo.linha, 'adicione', alvo, operando);
            }
            case tiposDeSimbolos.SUBTRAIA: {
                const operando = this.expressao(mensagemOperando);
                if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) || this.lexemaAtual() !== 'desde') {
                    throw this.erro(this.simboloAtual(), `Esperado "desde" após o valor em "${verbo.lexema}". Ex.: "Subtraia 1 desde o contador."`);
                }
                this.avancarEDevolverAnterior();
                const alvo = this.alvoAritmetico(verbo);
                this.consumirFimDeDeclaracao();
                return new OperacaoAritmetica(verbo.linha, 'subtraia', alvo, operando);
            }
            default: {
                const nomeVerbo = verbo.tipo === tiposDeSimbolos.MULTIPLIQUE ? 'multiplique' : 'divida';
                const alvo = this.alvoAritmetico(verbo);
                const operando = this.operandoAposPor(verbo);
                this.consumirFimDeDeclaracao();
                return new OperacaoAritmetica(verbo.linha, nomeVerbo, alvo, operando);
            }
        }
    }

    /**
     * O valor depois de "por", ou de "pelo"/"pela", que funcionam como o artigo
     * da referência seguinte: "por 10", "pela altura", "pelo denominador desta fração".
     */
    private operandoAposPor(verbo: Simbolo): Construto {
        const exemplo = verbo.tipo === tiposDeSimbolos.MULTIPLIQUE ? 'Multiplique o número por 10.' : 'Divida o número por 2.';
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PREPOSIÇÕES) && this.lexemaAtual() === 'por') {
            this.avancarEDevolverAnterior();
            return this.expressao(`Esperado um valor após "por".`);
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['pelo', 'pela', 'pelos', 'pelas'].includes(this.lexemaAtual())) {
            const contracao = this.avancarEDevolverAnterior();
            const mensagem = `Esperado um valor após "${contracao.lexema}".`;
            return this.continuarExpressao(this.restoReferencia(contracao), mensagem, false);
        }

        throw this.erro(this.simboloAtual(), `Esperado "por" após o alvo de "${verbo.lexema}". Ex.: "${exemplo}"`);
    }

    private declaracaoAtribua(): Atribua {
        const simboloInicial = this.avancarEDevolverAnterior();
        const mensagem = `Esperado um literal ou uma referência ao contexto após "Atribua".`;

        let valor: Construto;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['ao', 'à', 'aos', 'às'].includes(this.lexemaAtual())) {
            // A biblioteca original às vezes contrai também o valor: "Atribua à localização inicial desta linha à localização".
            valor = this.continuarExpressao(this.restoReferencia(this.avancarEDevolverAnterior()), mensagem, false);
        } else {
            if (!this.simboloAtualIniciaValor()) {
                throw this.erro(this.simboloAtual(), mensagem);
            }
            valor = this.expressao(mensagem);
        }

        // Atribua 123 para um número.
        // Atribua 456 para o número. -> reatribuição do valor da variável local número.
        // Atribua 456 ao número. -> o mesmo, com "ao" no lugar de "para o".
        // Atribua 10 à largura desta caixa. -> atribuição a um campo de estrutura.
        const alvo = this.destinoAposPara(
            `Esperado "para", "ao" ou "à" após o valor em "Atribua". Ex.: "Atribua 1 para um número." ou "Atribua 1 ao número."`
        );

        // Atribua o byte à cifra binária tal como um byte. -> o valor é convertido ao tipo indicado.
        const valorConvertido = this.sufixoTalComo(valor, false);

        this.consumirFimDeDeclaracao();

        return new Atribua(simboloInicial.linha, valorConvertido, alvo);
    }

    /**
     * Axiomas e estruturas:
     *   Uma contagem é um número.
     *   Uma caixa é uma estrutura com uma largura e uma altura.
     *   Um cabeçalho é uma estrutura com uma word denominada assinatura e 8 bytes denominados reservados.
     */
    private declaracaoDefinicaoTipo(): Axioma | Estrutura {
        const simboloInicial = this.avancarEDevolverAnterior();

        const nome = this.nomeCompostoObrigatorio(`Esperado um identificador após "${simboloInicial.lexema}".`);
        this.consumir(tiposDeSimbolos.VERBOS, `Esperado um símbolo do grupo 'VERBOS' após ${this.juntarNome(nome)}`);

        // Unidade de medida: "Um quadrado são 1440 unidades numéricas.", "Um cm são 254/100 polegadas."
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.NÚMERO)) {
            return this.definicaoUnidadeDeMedida(simboloInicial, this.juntarNome(nome));
        }

        if (!this.verificarSeSimboloAtualEIgualA(tiposDeSimbolos.ARTIGOS_INDEFINIDOS)) {
            throw this.erro(this.simboloAtual(), `Esperado um símbolo do grupo 'ARTIGOS_INDEFINIDOS' após 'VERBO'.`);
        }

        let nomeBase: string;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.ESTRUTURA)) {
            this.avancarEDevolverAnterior();
            nomeBase = 'estrutura';
        } else {
            nomeBase = this.juntarNome(
                this.nomeCompostoObrigatorio(`Esperado um identificador após um símbolo do grupo 'ARTIGOS_INDEFINIDOS'.`)
            );
        }

        if (this.simboloAtualECom()) {
            this.avancarEDevolverAnterior();
            // Bibliotecas antigas escrevem "conjunto" por "estrutura": "Uma caixa é um conjunto com ...".
            if (nomeBase === 'conjunto') nomeBase = 'estrutura';
            const campos = this.camposEstrutura();
            this.consumir(tiposDeSimbolos.PONTO, `Esperado ponto final após os campos de "${this.juntarNome(nome)}".`);
            return new Estrutura(simboloInicial.linha, this.juntarNome(nome), nomeBase, campos, simboloInicial.lexema.toLowerCase().startsWith('uma'));
        }

        if (nomeBase === 'estrutura') {
            throw this.erro(this.simboloAtual(), `Esperado "com" e uma lista de campos após "estrutura".`);
        }

        // "Um endereço de byte é um ponteiro [que aponta] para um byte."
        let apontaPara: string | undefined;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PARA) && this.simboloSeguinte()?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
            const para = this.avancarEDevolverAnterior();
            this.avancarEDevolverAnterior();
            apontaPara = this.juntarNome(this.nomeCompostoObrigatorio(`Esperado o tipo apontado após "${para.lexema}", como em "um ponteiro para um byte".`));
        }

        this.consumir(tiposDeSimbolos.PONTO, `Esperado um símbolo do grupo 'PONTO' após "${apontaPara ?? nomeBase}".`);

        return new Axioma(simboloInicial.linha, this.juntarNome(nome), nomeBase, simboloInicial.lexema.toLowerCase().startsWith('uma'), undefined, apontaPara);
    }

    /**
     * O restante de "Um <nome> é|são <escala> <tipo base>.", a partir da escala:
     * um número, uma fração ("254/100") ou um numeral misto ("3+1/2").
     */
    private definicaoUnidadeDeMedida(simboloInicial: Simbolo, nome: string): Axioma {
        const numero = this.avancarEDevolverAnterior();
        let escala = Number(numero.literal);
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.BARRA)) {
            this.avancarEDevolverAnterior();
            const denominador = this.consumir(tiposDeSimbolos.NÚMERO, `Esperado o denominador após "/" na escala de "${nome}".`);
            if (Number(denominador.literal) === 0) {
                throw this.erro(denominador, `O denominador da escala de "${nome}" não pode ser 0.`);
            }
            escala /= Number(denominador.literal);
        }
        if (escala === 0) {
            throw this.erro(numero, `A escala da unidade de medida "${nome}" não pode ser 0.`);
        }

        const nomeBase = this.juntarNome(this.nomeCompostoObrigatorio(
            `Esperado a unidade de base após a escala de "${nome}", como em "Um pé são 12 polegadas."`
        ));
        this.consumir(tiposDeSimbolos.PONTO, `Esperado ponto final após a unidade de base de "${nome}".`);
        return new Axioma(simboloInicial.linha, nome, nomeBase, simboloInicial.lexema.toLowerCase().startsWith('uma'), escala);
    }

    /**
     * O|A|Os|As <nome> é|são|está um|uma <tipo> [igual a|para <valor>].
     * O|A|Os|As <nome> é|são|está <valor>.
     * O|A|Os|As <nome> é|são|está um|uma <tipo> com|contendo <campos>.
     */
    private declaracaoGlobal(): Global {
        const artigo = this.avancarEDevolverAnterior();
        const nome = this.juntarNome(this.nomeCompostoObrigatorio(`Esperado o nome da variável global após "${artigo.lexema}".`));
        const exemplo = `como em "O número pi é um número igual a 3.14159." ou "O servidor padrão é "localhost"."`;
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.VERBOS) || !['é', 'são', 'está', 'estão'].includes(this.lexemaAtual())) {
            throw this.erro(this.simboloAtual(), `Esperado "é" após "${nome}" para declarar uma variável global, ${exemplo}`);
        }
        this.avancarEDevolverAnterior();

        const declaradaNaLinha = this.globaisDeclaradas.get(nome);
        if (declaradaNaLinha !== undefined) {
            throw this.erro(artigo, `A variável global "${nome}" já foi declarada na linha ${declaradaNaLinha}.`);
        }
        this.globaisDeclaradas.set(nome, artigo.linha);

        let tipo: string | undefined;
        let valor: Construto | undefined;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.ARTIGOS_INDEFINIDOS)) {
            this.avancarEDevolverAnterior();
            if (this.verificarTipoSimboloAtual(tiposDeSimbolos.ESTRUTURA)) {
                this.avancarEDevolverAnterior();
                tipo = 'estrutura';
            } else {
                tipo = this.juntarNome(this.nomeCompostoObrigatorio(`Esperado o tipo da variável global "${nome}".`));
            }
            if (this.simboloAtualECom() || this.lexemaAtual() === 'contendo') {
                // "O mouse é uma estrutura com uma tecla denominada botão esquerdo.": um tipo só desta variável.
                this.avancarEDevolverAnterior();
                if (tipo === 'conjunto') tipo = 'estrutura';
                const campos = this.camposEstrutura();
                this.consumir(tiposDeSimbolos.PONTO, `Esperado ponto final após os campos da variável global "${nome}".`);
                const tipoProprio = new Estrutura(artigo.linha, `${nome} (tipo próprio)`, tipo, campos);
                return new Global(artigo.linha, nome, tipoProprio.nome, undefined, tipoProprio);
            }
            if (tipo === 'estrutura') {
                throw this.erro(this.simboloAtual(), `Esperado "com" e os campos da variável global "${nome}", como em "O mouse é uma estrutura com uma tecla denominada botão esquerdo."`);
            }
            if (this.verificarTipoSimboloAtual(tiposDeSimbolos.IGUAL)) {
                this.avancarEDevolverAnterior();
                if (!['a', 'para'].includes(this.lexemaAtual())) {
                    throw this.erro(this.simboloAtual(), `Esperado "igual a" e o valor da variável global "${nome}", ${exemplo}`);
                }
                this.avancarEDevolverAnterior();
                valor = this.valorDeGlobal(nome, exemplo);
            }
        } else {
            valor = this.valorDeGlobal(nome, exemplo);
        }

        this.consumir(tiposDeSimbolos.PONTO, `Esperado ponto final após a declaração da variável global "${nome}".`);
        return new Global(artigo.linha, nome, tipo, valor);
    }

    /** O valor de uma variável global, incluindo frações como "1414213562/1000000000" e "-1/4". */
    private valorDeGlobal(nome: string, exemplo: string): Construto {
        const valor = this.expressao(`Esperado o valor da variável global "${nome}", ${exemplo}`);
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.BARRA)) return valor;

        const barra = this.avancarEDevolverAnterior();
        const denominador = this.expressao(`Esperado o denominador após "/" no valor da variável global "${nome}".`);
        return new Binario(barra.linha, valor, 'dividido por', denominador);
    }

    /**
     * Campos separados por vírgulas e pela conjunção "e":
     * "um X, um Y e uma altura", "um X, um Y, e uma altura".
     * "ou" separa alternativas que ocupam o mesmo lugar: em "um número denominado endereço ou um número
     * denominado deslocamento", o deslocamento fica sob o endereço, a menos que o campo diga sob qual campo fica.
     * Alternativas de tipos diferentes ("um código-fonte, ou um documento") ficam em campos separados.
     */
    private camposEstrutura(): CampoEstrutura[] {
        const campos: CampoEstrutura[] = [this.campoEstrutura()];

        while (true) {
            let alternativa = false;
            if (this.verificarTipoSimboloAtual(tiposDeSimbolos.VÍRGULA)) {
                this.avancarEDevolverAnterior();
                if (this.simboloAtualEConjuncaoSeparadora()) {
                    this.avancarEDevolverAnterior();
                } else if (this.lexemaAtual() === 'ou' && this.simboloSeguinte()?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
                    // "Um código-fonte, ou um ...": a vírgula antes de "ou" não muda a alternativa.
                    this.avancarEDevolverAnterior();
                    alternativa = true;
                }
            } else if (this.simboloAtualEConjuncaoSeparadora()) {
                this.avancarEDevolverAnterior();
            } else if (this.lexemaAtual() === 'ou' && this.simboloSeguinte()?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
                this.avancarEDevolverAnterior();
                alternativa = true;
            } else {
                break;
            }

            const campo = this.campoEstrutura();
            const anterior = campos[campos.length - 1];
            if (alternativa && campo.sob === undefined && (campo.tipo ?? campo.nome) === (anterior.tipo ?? anterior.nome)) {
                campo.sob = anterior.nome;
            }
            campos.push(campo);
        }

        return campos;
    }

    private campoEstrutura(): CampoEstrutura {
        let quantidade: number | undefined;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.NÚMERO)) {
            quantidade = this.avancarEDevolverAnterior().literal;
        } else {
            this.consumir(tiposDeSimbolos.ARTIGOS_INDEFINIDOS, `Esperado "um", "uma" ou uma quantidade no início do campo de estrutura.`);
        }

        // "sob" e "ou" encerram o nome do campo: "um número denominado número de cima sob o numerador",
        // "um número denominado endereço ou um número denominado deslocamento".
        const palavrasDeParadaAnteriores = this.palavrasDeParada;
        this.palavrasDeParada = new Set([...palavrasDeParadaAnteriores, 'sob', 'ou']);
        let campo: CampoEstrutura;
        try {
            const palavras = this.nomeCompostoObrigatorio(`Esperado o nome do campo de estrutura.`, true);

            campo = { ...this.nomeETipoDoCampo(palavras), quantidade };
            if (this.simboloAtualEDenominado()) {
                const simboloDenominado = this.avancarEDevolverAnterior();
                const nome = this.nomeCompostoObrigatorio(`Esperado um nome após "${simboloDenominado.lexema}".`, true);
                campo = { nome: this.juntarNome(nome), tipo: this.juntarNome(palavras), quantidade };
            }
        } finally {
            this.palavrasDeParada = palavrasDeParadaAnteriores;
        }

        if (this.lexemaAtual() === 'sob') {
            const sob = this.avancarEDevolverAnterior();
            const exemplo = `como em "Um número denominado número de cima sob o numerador".`;
            this.consumirUmDe([tiposDeSimbolos.ARTIGOS_DEFINIDOS], `Esperado "o" ou "a" após "${sob.lexema}", ${exemplo}`);
            campo.sob = this.juntarNome(this.nomeCompostoObrigatorio(`Esperado o nome do campo após "${sob.lexema}", ${exemplo}`, true));
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR)) {
            const qualificador = this.avancarEDevolverAnterior();
            if (!['referência', 'referencia'].includes(qualificador.literal)) {
                throw this.erro(qualificador, `Qualificador ${qualificador.lexema} não é aceito em campos de estrutura. O único aceito é "(referência)".`);
            }
            campo.referencia = true;
        }

        return campo;
    }

    /**
     * O nome e o tipo de um campo sem "denominado". Normalmente o nome é o tipo: "uma largura".
     * A biblioteca original também escreve o nome antes de um tipo primitivo: em "um numerador número",
     * o campo "numerador" é um número. Isso só vale para um nome de uma palavra, que não seja um tipo nem
     * uma palavra de ordem: "um próximo nó" e "um segundo número" continuam sendo nomes inteiros.
     * @param palavras As palavras do campo.
     * @returns O nome e, se for diferente do nome, o tipo.
     */
    private nomeETipoDoCampo(palavras: Simbolo[]): { nome: string, tipo?: string } {
        const [nome, tipo] = palavras.map(p => p.lexema.toLowerCase());
        if (palavras.length === 2 && tiposPrimitivos.includes(tipo) && !this.tiposConhecidos.has(nome) &&
            !distintivos.has(nome) && !palavrasDeOrdem.includes(nome)) {
            return { nome: palavras[0].lexema, tipo: palavras[1].lexema };
        }
        return { nome: this.juntarNome(palavras) };
    }

    /** Converta <expressão> para|ao|à|aos|às <alvo>. */
    private declaracaoConverta(): Converta {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `Ex.: "Converta o número para uma string."`;
        const origem = this.expressao(`Esperado o valor a converter após "${verbo.lexema}". ${exemplo}`);
        const alvo = this.destinoAposPara(`Esperado "para", "ao" ou "à" e o alvo da conversão após o valor em "${verbo.lexema}". ${exemplo}`);
        this.consumirFimDeDeclaracao();
        return new Converta(verbo.linha, origem, alvo);
    }

    private declaracaoEscreva(): Escreva {
        const simboloEscreva = this.avancarEDevolverAnterior();

        const mensagemDeErro = `Esperado ou um literal de texto, ou uma referência ao contexto, após "Escreva".`;
        if (!this.verificarTipoSimboloAtualEUmDe([
            tiposDeSimbolos.TEXTO, tiposDeSimbolos.NÚMERO, tiposDeSimbolos.SUBTRAÇÃO,
            tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA
        ])) {
            throw this.erro(this.simboloAtual(), mensagemDeErro);
        }
        const construtoArgumento = this.expressao(mensagemDeErro);

        this.consumirDestinoEscrevaOpcional();
        this.consumirFimDeDeclaracao();

        return new Escreva(simboloEscreva.linha, [construtoArgumento]);
    }

    /**
     * Consome destinos opcionais de saída padrão em "Escreva ... para a saída padrão." / "para StdOut." / "no console.".
     */
    private consumirDestinoEscrevaOpcional(): void {
        const destinos = [
            ['para', 'a', 'saída', 'padrão'],
            ['para', 'saída', 'padrão'],
            ['para', 'stdout'],
            ['para', 'a', 'saída', 'de', 'erro'],
            ['para', 'saída', 'de', 'erro'],
            ['para', 'stderr'],
            ['para', 'o', 'console'],
            ['para', 'console'],
            ['no', 'console'],
            ['em', 'console']
        ];

        for (const padrao of destinos) {
            if (padrao.every((palavra, i) => this.lexemaEm(this.atual + i) === palavra)) {
                this.atual += padrao.length;
                return;
            }
        }
    }

    /**
     * Um valor em uma condição: literal, "sim"/"não" ou referência ao contexto.
     */
    private valorCondicao(): Construto {
        return this.expressao(`Esperado um valor ou uma referência ao contexto na condição.`, true);
    }

    /**
     * Um valor depois de uma preposição: "igual a 5", "igual ao número",
     * "diferente de 5", "diferente do número".
     * Contrações ("ao", "à", "do", "da") funcionam como o artigo da referência seguinte.
     */
    private valorAposPreposicao(): Construto {
        const lexema = this.lexemaAtual();
        const seguinte = this.simboloSeguinte();
        const seguidoDeNome = seguinte?.tipo === tiposDeSimbolos.IDENTIFICADOR;

        if (['ao', 'à', 'aos', 'do', 'da', 'dos', 'das'].includes(lexema) && seguidoDeNome) {
            const referencia = this.restoReferencia(this.avancarEDevolverAnterior(), true);
            return this.continuarExpressao(referencia, `Esperado um valor na condição.`, true);
        }

        // "a" e "de" como preposições antes de um literal: "igual a 5", "diferente de 5".
        if (['a', 'de'].includes(lexema) && !seguidoDeNome) {
            this.avancarEDevolverAnterior();
        }

        return this.valorCondicao();
    }

    private consumirLexema(lexema: string, mensagemDeErro: string): Simbolo {
        if (this.lexemaAtual() === lexema) return this.avancarEDevolverAnterior();
        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    /**
     * Condições, no formato "<valor> [não] <verbo> <comparação>":
     *   o número for 0                      o número for igual a 0
     *   o número não for menor do que 10    o número for maior ou igual a 10
     *   o número estiver entre 1 e 10       o número for diferente de 0
     *   o texto estiver em branco           o texto estiver vazio
     *   a caixa for inexistente             o sinalizador estiver ativo
     */
    private condicao(): Construto {
        const decisor = this.tentarDecisor();
        if (decisor) return decisor;

        const condicao = this.condicaoNativa();
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR)) {
            const qualificador = this.simboloObrigatorio();
            if (!qualificadoresSemAcentos.includes(qualificador.literal)) {
                throw this.erro(
                    qualificador,
                    `Qualificador desconhecido em uma condição: ${qualificador.lexema}. ` +
                    `O único aceito é "(comparação de caracteres acentuados)", ou crie uma função com esse qualificador.`
                );
            }
            if (!operadoresComparativos.includes(condicao.operador)) {
                throw this.erro(qualificador, `${qualificador.lexema} só pode ser usado em condições que comparam valores, como em "Se a palavra for "ação" ${qualificador.lexema}".`);
            }
            this.avancarEDevolverAnterior();
            condicao.ignorarAcentos = true;
        }
        return condicao;
    }

    /**
     * Uma condição com um dos operadores da linguagem: "for", "estiver em branco", "começa com"...
     */
    private condicaoNativa(): Condicao {
        const linha = this.linhaAtual();
        const esquerda = this.valorCondicao();

        let negada = false;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS) && this.lexemaAtual() === 'não') {
            this.avancarEDevolverAnterior();
            negada = true;
        }

        // "começa com", "termina com" e "contém" fazem o papel do verbo.
        const verboDeTexto = this.lexemaAtual();
        if (verboDeTexto in verbosComCom) {
            this.avancarEDevolverAnterior();
            this.consumirLexema('com', `Esperado "com" após "${verboDeTexto}".`);
            return new Condicao(linha, esquerda, verbosComCom[verboDeTexto], negada, this.valorCondicao());
        }
        if (verbosDeConter.includes(verboDeTexto)) {
            this.avancarEDevolverAnterior();
            return new Condicao(linha, esquerda, 'contem', negada, this.valorCondicao());
        }

        this.consumir(tiposDeSimbolos.VERBOS, `Esperado um verbo na condição, como "for", "estiver", "começa com" ou "contém".`);

        const lexema = this.lexemaAtual();
        let operador: OperadorCondicao;
        switch (lexema) {
            case 'menor':
            case 'maior':
                this.avancarEDevolverAnterior();
                if (this.lexemaAtual() === 'ou') {
                    this.avancarEDevolverAnterior();
                    this.consumir(tiposDeSimbolos.IGUAL, `Esperado "igual" após "${lexema} ou".`);
                    operador = lexema === 'menor' ? 'menorOuIgual' : 'maiorOuIgual';
                    return new Condicao(linha, esquerda, operador, negada, this.valorAposPreposicao());
                }

                if (this.lexemaAtual() === 'do') this.avancarEDevolverAnterior();
                this.consumirLexema('que', `Esperado "do que" após "${lexema}".`);
                // "menor do que ou igual a", como na biblioteca original.
                if (this.lexemaAtual() === 'ou') {
                    this.avancarEDevolverAnterior();
                    this.consumir(tiposDeSimbolos.IGUAL, `Esperado "igual" após "${lexema} do que ou".`);
                    operador = lexema === 'menor' ? 'menorOuIgual' : 'maiorOuIgual';
                    return new Condicao(linha, esquerda, operador, negada, this.valorAposPreposicao());
                }
                operador = lexema === 'menor' ? 'menor' : 'maior';
                return new Condicao(linha, esquerda, operador, negada, this.valorCondicao());
            case 'igual':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'igual', negada, this.valorAposPreposicao());
            case 'diferente':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'diferente', negada, this.valorAposPreposicao());
            case 'entre':
                this.avancarEDevolverAnterior();
                const inicio = this.valorCondicao();
                this.consumirLexema('e', `Esperado "e" entre os dois limites de "entre".`);
                const fim = this.valorCondicao();
                return new Condicao(linha, esquerda, 'entre', negada, inicio, fim);
            case 'em':
                this.avancarEDevolverAnterior();
                if (this.lexemaAtual() === 'branco') {
                    this.avancarEDevolverAnterior();
                    return new Condicao(linha, esquerda, 'vazio', negada);
                }
                // "Se o trecho estiver em "abc"", "Se o vértice estiver em uns vértices".
                return new Condicao(linha, esquerda, 'contido', negada, this.valorCondicao());
            case 'na':
            case 'no':
            case 'nas':
            case 'nos':
            case 'numa':
            case 'num': {
                // "Se o subtexto estiver na string", "Se o vértice estiver nos vértices deste polígono".
                const contracao = this.avancarEDevolverAnterior();
                const texto = this.continuarExpressao(this.restoReferencia(contracao, true), `Esperado um valor após "${contracao.lexema}".`, true);
                return new Condicao(linha, esquerda, 'contido', negada, texto);
            }
            case 'vazio':
            case 'vazia':
            case 'vazios':
            case 'vazias':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'vazio', negada);
            case 'inexistente':
            case 'inexistentes':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'inexistente', negada);
            case 'ativo':
            case 'ativa':
            case 'ativos':
            case 'ativas':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'ativo', negada);
            case 'inativo':
            case 'inativa':
            case 'inativos':
            case 'inativas':
                this.avancarEDevolverAnterior();
                return new Condicao(linha, esquerda, 'inativo', negada);
            default:
                return new Condicao(linha, esquerda, 'igual', negada, this.valorCondicao());
        }
    }

    /**
     * Se <condição>, <declaração>; <declaração>; ... <declaração>.
     */
    private declaracaoSe(): Se {
        const simboloSe = this.avancarEDevolverAnterior();
        const condicao = this.condicao();
        this.consumir(tiposDeSimbolos.VÍRGULA, `Esperado "," após a condição de "Se".`);

        const corpo: Declaracao[] = [];
        do {
            const simbolo = this.simboloAtual();
            if (simbolo === undefined) {
                throw this.erro(simbolo, `Esperado ponto final para encerrar o "Se" iniciado na linha ${simboloSe.linha}.`);
            }

            if (simbolo.tipo === tiposDeSimbolos.SE) {
                throw this.erro(simbolo, `Uma condição não pode conter outra condição. Use uma declaração "Se" separada.`);
            }

            if (!declaracoesPermitidasEmCondicao.includes(simbolo.tipo)) {
                throw this.erro(simbolo, `"${simbolo.lexema}" não pode ser usado dentro de uma condição.`);
            }

            if (simbolo.tipo === tiposDeSimbolos.IDENTIFICADOR && verbosDeProtecao.includes(this.lexemaAtual())) {
                throw this.erro(simbolo, `"${simbolo.lexema}" não pode ser usado dentro de uma condição. Use-o no início da rotina.`);
            }

            corpo.push(this.resolverDeclaracao());
        } while (this.ultimoTerminador !== tiposDeSimbolos.PONTO);

        return new Se(simboloSe.linha, condicao, corpo);
    }

    private declaracaoControleFluxo(): Declaracao {
        const simbolo = this.avancarEDevolverAnterior();
        if (simbolo.tipo === tiposDeSimbolos.RETORNE && this.rotinaAtual?.eFuncao) {
            throw this.erro(simbolo, `Funções terminam com "Diga sim." ou "Diga não.", e não com "Retorne".`);
        }
        this.consumirFimDeDeclaracao();

        switch (simbolo.tipo) {
            case tiposDeSimbolos.ITERE:
                return new Itere(simbolo.linha);
            case tiposDeSimbolos.REITERE:
                return new Reitere(simbolo.linha);
            case tiposDeSimbolos.PARE:
                return new Pare(simbolo.linha);
            default:
                return new Retorne(simbolo.linha);
        }
    }

    // ----------------------------------------------------------------------
    // Rotinas
    // ----------------------------------------------------------------------

    private lexemaEm(indice: number): string {
        return (this.simbolos[indice]?.lexema ?? '').toLowerCase();
    }

    /**
     * Verifica se um cabeçalho de rotina começa no índice: "Rotina para que se",
     * "Função para que se", "Procedimento para que se" ou "Para que se",
     * sempre no início da linha.
     * @returns A quantidade de símbolos antes do verbo, ou 0 se não for um cabeçalho.
     */
    private tamanhoInicioCabecalho(indice: number): number {
        const simbolo = this.simbolos[indice];
        // A biblioteca original tem cabeçalhos recuados por um espaço, por engano: " Rotina para que se ...".
        if (!simbolo || simbolo.coluna > 1) return 0;

        if (iniciosDeCabecalho.includes(this.lexemaEm(indice)) &&
            this.lexemaEm(indice + 1) === 'para' && this.lexemaEm(indice + 2) === 'que' && this.lexemaEm(indice + 3) === 'se') {
            return 4;
        }

        if (simbolo.coluna === 0 && this.lexemaEm(indice) === 'para' && this.lexemaEm(indice + 1) === 'que' && this.lexemaEm(indice + 2) === 'se') {
            return 3;
        }

        return 0;
    }

    /** Funções começam com "... para que se determine se" ou, na biblioteca original, "... para que se decida se". */
    private cabecalhoEFuncao(indice: number): boolean {
        const tamanho = this.tamanhoInicioCabecalho(indice);
        return ['determine', 'decida'].includes(this.lexemaEm(indice + tamanho)) && this.lexemaEm(indice + tamanho + 1) === 'se';
    }

    /**
     * Lê um cabeçalho, do início ("Rotina") até ":" ou ";".
     * Parâmetros são introduzidos por artigos indefinidos ("um número");
     * todo o resto são palavras fixas que a chamada precisa repetir.
     */
    private cabecalho(rotina: DefinicaoRotina): { cabecalho: Cabecalho, terminador: string } {
        const inicio = this.atual;
        this.atual += this.tamanhoInicioCabecalho(this.atual);
        if (rotina.eFuncao) this.atual += 2; // "determine se" ou "decida se"

        const unidades: UnidadeCabecalho[] = [];
        const parametros: ParametroRotina[] = [];
        while (!this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.DOIS_PONTOS, tiposDeSimbolos.PONTO_E_VÍRGULA])) {
            const simbolo = this.simboloAtual();
            if (simbolo === undefined || simbolo.tipo === tiposDeSimbolos.PONTO) {
                throw this.erro(
                    this.simbolos[inicio],
                    `Esperado ":" no final do cabeçalho da rotina (ou ";" antes de um cabeçalho alternativo).`
                );
            }

            const seguinte = this.simboloSeguinte();
            // "duma listagem" é "de uma listagem": a preposição é palavra fixa, e o artigo inicia um parâmetro.
            const partes = contracoes[simbolo.lexema.toLowerCase()];
            const contracaoIndefinida = simbolo.tipo === tiposDeSimbolos.CONTRAÇÕES && partes !== undefined &&
                ['um', 'uma', 'uns', 'umas'].includes(partes[1]) && seguinte?.tipo === tiposDeSimbolos.IDENTIFICADOR;
            if (contracaoIndefinida) unidades.push({ tipo: 'palavra', lexema: partes[0] });
            if ((simbolo.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS || contracaoIndefinida) && seguinte?.tipo === tiposDeSimbolos.IDENTIFICADOR) {
                this.avancarEDevolverAnterior();
                const inicioNome = this.atual;
                let tipo = this.juntarNome(this.nomeParametro());
                // "umas listas em umas listas anteriores": cortado no tipo, o nome repetiria um parâmetro.
                if (parametros.some(p => p.nome === tipo)) {
                    this.atual = inicioNome;
                    tipo = this.juntarNome(this.nomeParametro(false));
                }
                // "um nome denominado nome do campo": o parâmetro "nome do campo", do tipo "nome".
                let nome = tipo;
                if (this.simboloAtualEDenominado()) {
                    const denominado = this.avancarEDevolverAnterior();
                    if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) {
                        throw this.erro(this.simboloAtual(), `Esperado o nome do parâmetro após "${denominado.lexema}".`);
                    }
                    nome = this.juntarNome(this.nomeParametro(false));
                }
                if (parametros.some(p => p.nome === nome)) {
                    throw this.erro(simbolo, `O cabeçalho tem dois parâmetros chamados "${nome}". Use, por exemplo, "um ${nome}" e "um segundo ${nome}".`);
                }
                const parametro = { nome, tipo };
                parametros.push(parametro);
                unidades.push({ tipo: 'parametro', parametro });
                continue;
            }

            if (simbolo.tipo === tiposDeSimbolos.QUALIFICADOR) {
                unidades.push({ tipo: 'qualificador', texto: this.avancarEDevolverAnterior().literal });
                continue;
            }

            unidades.push({ tipo: 'palavra', lexema: this.avancarEDevolverAnterior().lexema.toLowerCase() });
        }

        if (unidades.length === 0 || (!rotina.eFuncao && unidades[0].tipo !== 'palavra')) {
            throw this.erro(this.simbolos[inicio], `O cabeçalho da rotina precisa de um verbo depois de "para que se".`);
        }

        const texto = this.simbolos.slice(inicio, this.atual).map(s => s.lexema).join(' ');
        const terminador = this.avancarEDevolverAnterior().tipo;
        return { cabecalho: { rotina, unidades, parametros, texto }, terminador };
    }

    /**
     * O nome de um parâmetro de cabeçalho. Termina antes de uma palavra seguida
     * de outro parâmetro: em "um byte de uma string", o parâmetro é "byte",
     * e "de" é uma palavra fixa. Já em "uma caixa de texto", o nome é "caixa de texto".
     * @param terminarNoTipo Se o nome termina num tipo conhecido do início dele. Não termina no nome
     * dado por "denominado": em "um nome denominado nome da estrutura", o parâmetro é "nome da estrutura".
     */
    private nomeParametro(terminarNoTipo: boolean = true): Simbolo[] {
        const palavras: Simbolo[] = [];
        // Como em nomeComposto, "estrutura" pode continuar um nome: "um campo de estrutura".
        while (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) ||
            (palavras.length > 0 && this.verificarTipoSimboloAtual(tiposDeSimbolos.ESTRUTURA))) {
            if (palavras.length > 0 && this.simboloSeguinte()?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) break;
            if (this.simboloAtualEConjuncaoSeparadora()) break;
            palavras.push(this.avancarEDevolverAnterior());
        }

        if (palavras.length === 0) {
            throw this.erro(this.simboloAtual(), `Esperado o nome do parâmetro.`);
        }

        // Se o nome começa por um tipo conhecido, o parâmetro termina no tipo:
        // em "uma caixa dentro de uma segunda caixa", os parâmetros são "caixa" e "segunda caixa",
        // e "dentro de" são palavras fixas.
        // Se o nome termina numa conjunção ou no fim do cabeçalho, ele não leva a outro parâmetro e fica
        // inteiro: em "umas linhas de texto selecionadas e umas segundas linhas de texto", o parâmetro
        // é "linhas de texto selecionadas", e não "linhas de texto"; em "usando uma malha quadriculada
        // de par de números:", é "malha quadriculada de par de números", como o corpo da rotina o chama.
        if (!terminarNoTipo || this.simboloAtualEConjuncaoSeparadora()) {
            return palavras;
        }
        const tamanho = this.tamanhoDoTipoNoInicio(palavras.map(p => p.lexema.toLowerCase()));
        // No fim do cabeçalho, só fica inteiro um nome cujo resto não seja uma frase: "um arquivo de som
        // e espere:" e "uma string possui alguma vogal acentuada:" terminam no tipo.
        const fimDoCabecalho = this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.DOIS_PONTOS, tiposDeSimbolos.PONTO_E_VÍRGULA, tiposDeSimbolos.QUALIFICADOR]);
        const resto = palavras.slice(tamanho).map(p => p.lexema.toLowerCase());
        if (fimDoCabecalho && !resto.some(palavra => ['e', 'ou'].includes(palavra) || palavra in formasVerbais)) {
            return palavras;
        }
        if (tamanho > 0 && tamanho < palavras.length) {
            this.atual -= palavras.length - tamanho;
            return palavras.slice(0, tamanho);
        }

        return palavras;
    }

    /**
     * Quantas palavras a partir do símbolo atual formam uma unidade de medida, isto é,
     * o nome de um tipo no singular ou no plural: "2 quadrados", "1 unidade numérica".
     * Como no original, qualquer tipo serve; o interpretador verifica se ele é numérico.
     * Devolve 0 se não houver unidade.
     */
    private tamanhoDaUnidadeAtual(): number {
        if (this.operadorAritmeticoAtual()) return 0;
        const palavras: string[] = [];
        for (let indice = this.atual; this.simbolos[indice]?.tipo === tiposDeSimbolos.IDENTIFICADOR; indice++) {
            palavras.push(this.lexemaEm(indice));
        }
        for (let tamanho = palavras.length; tamanho > 0; tamanho--) {
            if (this.formasDeUnidades.has(palavras.slice(0, tamanho).join(' '))) return tamanho;
        }
        return 0;
    }

    /**
     * Quantas palavras do início do nome formam um tipo conhecido, contando
     * distintivos como "segundo" e "outro" antes dele. Devolve 0 se nenhuma formar.
     */
    private tamanhoDoTipoNoInicio(palavras: string[]): number {
        let inicio = 0;
        while (inicio < palavras.length - 1 && distintivos.has(palavras[inicio])) inicio++;

        for (let fim = palavras.length; fim > inicio; fim--) {
            const candidato = palavras.slice(inicio, fim).join(' ');
            if (this.tiposConhecidos.has(candidato) || (candidato.endsWith('s') && this.tiposConhecidos.has(candidato.slice(0, -1)))) {
                return fim;
            }
        }

        return 0;
    }

    /**
     * Coleta os nomes dos tipos definidos no programa ("Uma caixa é ..."),
     * para delimitar os nomes de parâmetros nos cabeçalhos.
     */
    private coletarTipos(): void {
        this.coletarNomesGlobaisEspeciais();
        this.tiposConhecidos = new Set(tiposPrimitivos);
        for (let indice = 0; indice < this.simbolos.length; indice++) {
            const simbolo = this.simbolos[indice];
            if (simbolo.coluna !== 0 || simbolo.tipo !== tiposDeSimbolos.ARTIGOS_INDEFINIDOS) continue;

            const palavras: string[] = [];
            let atual = indice + 1;
            while (this.simbolos[atual]?.tipo === tiposDeSimbolos.IDENTIFICADOR ||
                (palavras.length > 0 && this.simbolos[atual]?.tipo === tiposDeSimbolos.ESTRUTURA)) {
                palavras.push(this.lexemaEm(atual));
                atual++;
            }

            if (palavras.length > 0 && this.simbolos[atual]?.tipo === tiposDeSimbolos.VERBOS) {
                const nome = palavras.join(' ');
                this.tiposConhecidos.add(nome);
                // "Um vértice é uma lista ..." também define a lista encadeada "uns vértices".
                if (this.simbolos[atual + 1]?.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS && this.lexemaEm(atual + 2) === 'lista') {
                    for (const plural of pluraisDoTipo(nome)) this.tiposConhecidos.add(plural);
                }
            }
        }

        // Tipos de texto, sinalizador e estrutura não medem nada: só os numéricos e os do programa servem de unidade.
        this.formasDeUnidades = new Set();
        for (const nome of [...this.tiposConhecidos].filter(nome => !tiposPrimitivos.includes(nome) || ['número', 'byte'].includes(nome))) {
            this.formasDeUnidades.add(nome);
            // "pixels" e "kilobytes" seguem o plural do inglês, além das formas em português.
            this.formasDeUnidades.add(nome + 's');
            for (const plural of pluraisDoTipo(nome)) this.formasDeUnidades.add(plural);
        }
    }

    /**
     * Palavras da linguagem que a biblioteca original usa também em nomes, logo depois de um artigo:
     * "um comece largura", "o comece largura". Nessa posição, viram identificadores.
     */
    private reclassificarPalavrasEmNomes(): void {
        const artigos = [tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.ARTIGOS_INDEFINIDOS, tiposDeSimbolos.CONTRAÇÕES];
        for (let indice = 1; indice < this.simbolos.length - 1; indice++) {
            const simbolo = this.simbolos[indice];
            const reclassificavel = simbolo.tipo === tiposDeSimbolos.COMECE ||
                (simbolo.tipo === tiposDeSimbolos.VERBOS && !(simbolo.lexema.toLowerCase() in formasVerbais));
            if (reclassificavel && artigos.includes(this.simbolos[indice - 1].tipo) &&
                this.simbolos[indice + 1].tipo === tiposDeSimbolos.IDENTIFICADOR && this.simbolos[indice + 1].linha === simbolo.linha) {
                simbolo.tipo = tiposDeSimbolos.IDENTIFICADOR;
            }
        }
    }

    /**
     * Coleta os nomes de variáveis globais que têm palavras da linguagem ou sinais:
     * "O símbolo menor do que é um byte igual a 60.", "O sinal de /milheiro é um byte igual a 137.".
     * O nome vai do artigo, no início da linha, até "é", "são", "está" ou "estão" na mesma linha.
     */
    private coletarNomesGlobaisEspeciais(): void {
        const especiais = new Map<string, string[]>();
        const separadores = [tiposDeSimbolos.PONTO, tiposDeSimbolos.VÍRGULA, tiposDeSimbolos.PONTO_E_VÍRGULA,
            tiposDeSimbolos.DOIS_PONTOS, tiposDeSimbolos.TEXTO, tiposDeSimbolos.NÚMERO];
        for (let indice = 0; indice < this.simbolos.length; indice++) {
            const artigo = this.simbolos[indice];
            if (artigo.coluna !== 0 || artigo.tipo !== tiposDeSimbolos.ARTIGOS_DEFINIDOS) continue;
            if (this.simbolos[indice + 1]?.tipo !== tiposDeSimbolos.IDENTIFICADOR) continue;

            let atual = indice + 1;
            let especial = false;
            while (atual < this.simbolos.length && this.simbolos[atual].linha === artigo.linha && atual - indice <= 10) {
                const simbolo = this.simbolos[atual];
                if (simbolo.tipo === tiposDeSimbolos.VERBOS && ['é', 'são', 'está', 'estão'].includes(this.lexemaEm(atual))) break;
                if (separadores.includes(simbolo.tipo)) break;
                if (simbolo.tipo !== tiposDeSimbolos.IDENTIFICADOR) especial = true;
                atual++;
            }

            if (!especial || this.simbolos[atual]?.tipo !== tiposDeSimbolos.VERBOS || this.simbolos[atual].linha !== artigo.linha) continue;
            const nome = this.simbolos.slice(indice + 1, atual).map(s => s.lexema.toLowerCase());
            especiais.set(nome.join(' '), nome);
        }
        this.nomesGlobaisEspeciais = [...especiais.values()].sort((a, b) => b.length - a.length);
    }

    /**
     * Primeira passagem: coleta os cabeçalhos de todas as rotinas, para que
     * chamadas possam aparecer antes das definições.
     */
    private coletarRotinas(): void {
        this.cabecalhos = [];
        this.catalogoRotinas.limpar();
        this.rotinasPorInicio = new Map();
        this.rotinaPrincipal = null;

        let indice = 0;
        while (indice < this.simbolos.length) {
            if (!this.tamanhoInicioCabecalho(indice)) {
                indice++;
                continue;
            }

            const rotina = new DefinicaoRotina(this.simbolos[indice].linha, this.cabecalhoEFuncao(indice));
            this.atual = indice;
            try {
                while (true) {
                    const { cabecalho, terminador } = this.cabecalho(rotina);
                    rotina.cabecalhos.push(cabecalho);
                    // Como no original, um cabeçalho seguido de outro é uma alternativa, mesmo terminado em ":":
                    // "Rotina para que se inverta uma cor:" / "Rotina para que se reverta uma cor:" / corpo.
                    if (terminador === tiposDeSimbolos.DOIS_PONTOS &&
                        !(this.tamanhoInicioCabecalho(this.atual) && this.cabecalhoEFuncao(this.atual) === rotina.eFuncao)) break;
                    if (!this.tamanhoInicioCabecalho(this.atual)) {
                        throw this.erro(this.simboloAtual(), `Esperado outro cabeçalho ("Rotina para que se ...") após ";".`);
                    }
                }
            } catch (erro) {
                if (!this.recuperarErros) throw erro;
                this.registrarFalha(erro, indice);
                this.cabecalhosInvalidos.add(indice);
                this.atual = indice;
                this.sincronizar();
                indice = this.atual;
                continue;
            }

            rotina.fimCabecalhos = this.atual;
            if (!rotina.eFuncao && rotina.cabecalhos.some(cabecalho => this.eCabecalhoPrincipal(cabecalho))) {
                rotina.ePrincipal = true;
                this.rotinaPrincipal = rotina;
            }
            this.catalogoRotinas.registrarRotina(rotina);
            this.cabecalhos.push(...rotina.cabecalhos);
            this.rotinasPorInicio.set(indice, rotina);
            indice = this.atual;
        }

        this.atual = 0;
    }

    /**
     * Verifica se o cabeçalho é o da rotina principal: "Rotina para que se execute o programa:".
     * @param cabecalho O cabeçalho a verificar.
     * @returns Verdadeiro se o cabeçalho for "execute o programa", sem parâmetros.
     */
    private eCabecalhoPrincipal(cabecalho: Cabecalho): boolean {
        const palavras = cabecalho.unidades.map(unidade => unidade.tipo === 'palavra' ? normalizarPalavra(unidade.lexema.toLowerCase()) : '');
        return palavras.join(' ') === 'execute o programa';
    }

    /**
     * Verifica se o corpo de uma rotina termina no símbolo do índice.
     *
     * Sem rotina principal, o corpo é formado pelas linhas indentadas logo abaixo do cabeçalho.
     * Com ela, como no compilador original, a indentação não importa: o corpo vai até o próximo
     * cabeçalho de rotina, definição de tipo ("Uma contagem é um número.") ou variável global
     * ("O fatorial é um número.").
     * @param indice O índice do símbolo que inicia a próxima declaração.
     * @returns Verdadeiro se o símbolo não faz mais parte do corpo.
     */
    private fimDoCorpoDaRotina(indice: number): boolean {
        const simbolo = this.simbolos[indice];
        if (simbolo === undefined || this.tamanhoInicioCabecalho(indice)) return true;
        if (!this.rotinaPrincipal) return simbolo.coluna === 0;
        return simbolo.tipo === tiposDeSimbolos.ARTIGOS_DEFINIDOS || simbolo.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS;
    }

    /**
     * Uma definição de rotina: cabeçalhos e o corpo logo abaixo.
     * Veja `fimDoCorpoDaRotina` para onde o corpo termina.
     */
    private declaracaoRotina(): DefinicaoRotina {
        const inicio = this.simboloAtual();
        if (this.rotinaAtual) {
            throw this.erro(inicio, `Rotinas não podem ser definidas dentro de outras rotinas.`);
        }

        const rotina = this.rotinasPorInicio.get(this.atual);
        if (!rotina) throw this.erro(inicio, `Cabeçalho de rotina não catalogado na primeira passagem.`);
        this.atual = rotina.fimCabecalhos;
        this.rotinaAtual = rotina;
        try {
            for (let simbolo = this.simboloAtual(); !this.fimDoCorpoDaRotina(this.atual); simbolo = this.simboloAtual()) {
                if (simbolo!.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS) {
                    throw this.erro(simbolo, `Definições de tipos não podem ficar dentro de rotinas.`);
                }
                const declaracao = this.resolverDeclaracao();
                if (rotina.ePrincipal && declaracao instanceof Chamada && declaracao.candidatos.some(candidato => candidato.cabecalho.rotina === rotina)) {
                    throw this.erro(
                        simbolo,
                        `A rotina "execute o programa" é executada automaticamente e não deve ser chamada. ` +
                        `Como no compilador original, uma rotina só termina no próximo cabeçalho de rotina, definição de tipo ` +
                        `ou variável global, e não no fim da indentação: aqui, "Execute o programa." faria parte da própria rotina, ` +
                        `chamando-a sem fim. Remova esta linha.`
                    );
                }
                rotina.corpo.push(declaracao);
            }
        } finally {
            this.rotinaAtual = null;
        }

        if (rotina.corpo.length === 0) {
            throw this.erro(inicio, `A rotina "${rotina.cabecalhos[0].texto}" não tem corpo. As declarações do corpo devem ficar nas linhas seguintes, indentadas.`);
        }

        return rotina;
    }

    /**
     * Tenta ler, a partir de `inicio`, uma frase que corresponda ao cabeçalho.
     * Não registra erros: se a frase não corresponder, devolve `undefined`.
     * @param permitirNegacao Em condições, aceita "não" antes de um verbo: "Se a caixa NÃO estiver dentro da segunda caixa".
     * @param eFim Verifica o símbolo que deve vir logo depois da frase.
     */
    private casarCabecalho(
        cabecalho: Cabecalho,
        inicio: number,
        permitirNegacao: boolean,
        eFim: (simbolo: Simbolo | undefined) => boolean
    ): { argumentos: Construto[], negada: boolean, fim: number } | undefined {
        const quantidadeErros = this.erros.length;
        this.atual = inicio;
        try {
            const argumentos: Construto[] = [];
            let negada = false;
            let artigoPendente: Simbolo | null = null;
            const unidades = cabecalho.unidades;

            for (let i = 0; i < unidades.length; i++) {
                const unidade = unidades[i];
                const proxima = unidades[i + 1];

                if (unidade.tipo === 'parametro') {
                    this.palavrasDeParada = new Set();
                    if (proxima?.tipo === 'palavra') {
                        // "um tipo pode ser ..." também encerra o nome em "Se o tipo puder ser ...".
                        for (const forma of formasEquivalentes(proxima.lexema)) this.palavrasDeParada.add(forma);
                        for (const [contracao, [preposicao]] of Object.entries(contracoes)) {
                            if (preposicoesEquivalentes(proxima.lexema, preposicao)) this.palavrasDeParada.add(contracao);
                        }
                    }

                    const mensagem = `Esperado um valor para "${unidade.parametro.nome}".`;
                    if (artigoPendente) {
                        argumentos.push(this.continuarExpressao(this.restoReferencia(artigoPendente, true), mensagem, true));
                        artigoPendente = null;
                    } else {
                        if (!this.simboloAtualIniciaValor()) return undefined;
                        argumentos.push(this.expressao(mensagem, true));
                    }
                    this.palavrasDeParada = new Set();
                    continue;
                }

                if (artigoPendente) return undefined;

                if (unidade.tipo === 'qualificador') {
                    const simbolo = this.simboloAtual();
                    if (simbolo?.tipo !== tiposDeSimbolos.QUALIFICADOR || simbolo.literal !== unidade.texto) return undefined;
                    this.avancarEDevolverAnterior();
                    continue;
                }

                // A negação vem antes de um verbo, ou de qualquer palavra do cabeçalho: "Se o usuário não decidiu-se".
                if (permitirNegacao && !negada && this.lexemaAtual() === 'não' &&
                    (unidade.lexema in formasVerbais || normalizarPalavra(this.lexemaEm(this.atual + 1)) === normalizarPalavra(unidade.lexema))) {
                    this.avancarEDevolverAnterior();
                    negada = true;
                }

                const lexema = this.lexemaAtual();
                // Como em Plain English, "nada" é "não algo": "Se nada estiver selecionado na caixa de texto"
                // chama a função "determine se algo está selecionado em uma caixa de texto" e nega a resposta.
                // A biblioteca original ainda escreve "something" em alguns cabeçalhos.
                if (palavrasDeAlgo.includes(unidade.lexema) && (palavrasDeAlgo.includes(lexema) || (lexema === 'nada' && permitirNegacao && !negada))) {
                    if (lexema === 'nada') negada = true;
                    this.avancarEDevolverAnterior();
                    continue;
                }

                if (lexema !== '' && normalizarPalavra(lexema) === normalizarPalavra(unidade.lexema)) {
                    this.avancarEDevolverAnterior();
                    continue;
                }

                // O cabeçalho contrai e a chamada não: "obtenha uma caixa PELO cursor" e "Obtenha uma caixa POR O cursor".
                const partesDoCabecalho = contracoes[unidade.lexema];
                if (partesDoCabecalho && preposicoesEquivalentes(partesDoCabecalho[0], lexema) &&
                    normalizarPalavra(this.lexemaEm(this.atual + 1)) === normalizarPalavra(partesDoCabecalho[1])) {
                    this.avancarEDevolverAnterior();
                    this.avancarEDevolverAnterior();
                    continue;
                }

                // "a as formas" é "às formas", sem a contração: corresponde a "para umas formas".
                if (lexema === 'a' && proxima?.tipo === 'parametro' && preposicoesEquivalentes(unidade.lexema, 'a') &&
                    [tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.ARTIGOS_INDEFINIDOS].includes(this.simbolos[this.atual + 1]?.tipo)) {
                    this.avancarEDevolverAnterior();
                    continue;
                }

                const partes = contracoes[lexema];
                if (partes && preposicoesEquivalentes(unidade.lexema, partes[0])) {
                    if (proxima?.tipo === 'palavra' && proxima.lexema === partes[1]) {
                        this.avancarEDevolverAnterior();
                        i++; // A contração cobre a preposição e o artigo do cabeçalho.
                        continue;
                    }

                    if (proxima?.tipo === 'parametro') {
                        artigoPendente = this.avancarEDevolverAnterior(); // Será o artigo do próximo argumento.
                        continue;
                    }
                }

                return undefined;
            }

            if (artigoPendente || !eFim(this.simboloAtual())) return undefined;
            return { argumentos, negada, fim: this.atual };
        } catch (erro) {
            if (erro instanceof ErroAvaliadorSintatico) return undefined;
            throw erro;
        } finally {
            this.erros.length = quantidadeErros;
            this.palavrasDeParada = new Set();
        }
    }

    /**
     * Procura as rotinas cujo cabeçalho corresponde à frase que começa no símbolo atual.
     * Todas as rotinas que correspondem são candidatas; a escolha final é feita na execução.
     */
    private procurarRotinas(
        funcoes: boolean,
        permitirNegacao: boolean,
        eFim: (simbolo: Simbolo | undefined) => boolean
    ): { candidatos: CandidatoChamada[], negada: boolean } | undefined {
        const inicio = this.atual;
        const candidatos: CandidatoChamada[] = [];
        let fim = -1;
        let negada = false;

        const cabecalhosCandidatos = this.catalogoRotinas.obterCabecalhosCandidatos(funcoes, this.lexemaEm(inicio));

        for (const cabecalho of cabecalhosCandidatos) {
            if (cabecalho.rotina.eFuncao !== funcoes) continue;
            const primeira = cabecalho.unidades[0];
            if (!funcoes && (primeira.tipo !== 'palavra' || normalizarPalavra(primeira.lexema) !== normalizarPalavra(this.lexemaEm(inicio)))) continue;

            const resultado = this.casarCabecalho(cabecalho, inicio, permitirNegacao, eFim);
            if (!resultado || (fim !== -1 && resultado.fim !== fim)) continue;

            if (candidatos.length === 0) negada = resultado.negada;
            candidatos.push({ cabecalho, argumentos: resultado.argumentos });
            fim = resultado.fim;
        }

        this.atual = candidatos.length > 0 ? fim : inicio;
        return candidatos.length > 0 ? { candidatos, negada } : undefined;
    }

    /** Uma chamada de rotina usada como declaração: "Delimite o número para 1 e a contagem." */
    private tentarChamada(): Chamada | undefined {
        const linha = this.simboloObrigatorio().linha;
        const encontradas = this.procurarRotinas(false, false, simbolo =>
            simbolo?.tipo === tiposDeSimbolos.PONTO || simbolo?.tipo === tiposDeSimbolos.PONTO_E_VÍRGULA
        );
        if (!encontradas) return undefined;

        this.consumirFimDeDeclaracao();
        return new Chamada(linha, encontradas.candidatos);
    }

    /** Uma função usada como condição: "Se a caixa estiver dentro da segunda caixa,". */
    private tentarDecisor(): ChamadaDecisor | undefined {
        const linha = this.linhaAtual();
        const encontradas = this.procurarRotinas(true, true, simbolo => simbolo?.tipo === tiposDeSimbolos.VÍRGULA);
        if (!encontradas) return undefined;

        return new ChamadaDecisor(linha, encontradas.candidatos, encontradas.negada);
    }

    /** "Diga sim." ou "Diga não.", somente dentro de funções. */
    private declaracaoDiga(): Diga {
        const simbolo = this.avancarEDevolverAnterior();
        if (!this.rotinaAtual?.eFuncao) {
            throw this.erro(simbolo, `"Diga" só pode ser usado dentro de uma função ("Função para que se determine se ...").`);
        }

        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS)) {
            throw this.erro(this.simboloAtual(), `Esperado "sim" ou "não" após "Diga".`);
        }

        const valor = this.avancarEDevolverAnterior().lexema.toLowerCase() === 'sim';
        this.consumirFimDeDeclaracao();
        return new Diga(simbolo.linha, valor);
    }

    private textoAteOFimDaDeclaracao(): string {
        const lexemas: string[] = [];
        for (let i = this.atual; i < this.simbolos.length; i++) {
            const tipo = this.simbolos[i].tipo;
            if (tipo === tiposDeSimbolos.PONTO || tipo === tiposDeSimbolos.PONTO_E_VÍRGULA) break;
            lexemas.push(this.simbolos[i].lexema);
        }
        return lexemas.join(' ');
    }

    /**
     * Classifique <lista> [por|pelo|pela <campo>] [(crescentemente)|(decrescentemente)|(regressivamente)].
     */
    private declaracaoClassifique(): Classifique {
        const verbo = this.avancarEDevolverAnterior();
        const lista = this.referencia(`Esperada a lista após "${verbo.lexema}", como em "Classifique as tarefas por prioridade."`);

        let campo: string | undefined;
        const mensagemCampo = `Esperado o nome de um campo dos itens, como em "por prioridade" ou "pelo nome".`;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PREPOSIÇÕES) && this.lexemaAtual() === 'por') {
            this.avancarEDevolverAnterior();
            if (this.verificarTipoSimboloAtual(tiposDeSimbolos.ARTIGOS_DEFINIDOS)) this.avancarEDevolverAnterior();
            campo = this.juntarNome(this.nomeCompostoObrigatorio(mensagemCampo));
        } else if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['pelo', 'pela', 'pelos', 'pelas'].includes(this.lexemaAtual())) {
            this.avancarEDevolverAnterior();
            campo = this.juntarNome(this.nomeCompostoObrigatorio(mensagemCampo));
        }

        let decrescente = false;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR)) {
            const qualificador = this.simboloObrigatorio().literal;
            if (['decrescentemente', 'regressivamente'].includes(qualificador)) {
                decrescente = true;
            } else if (!['crescentemente', 'progressivamente'].includes(qualificador)) {
                throw this.erro(
                    this.simboloAtual(),
                    `Qualificador desconhecido em "${verbo.lexema}": ${this.simboloObrigatorio().lexema}. ` +
                    `Use (crescentemente) ou (decrescentemente), ou crie uma rotina com esse qualificador.`
                );
            }
            this.avancarEDevolverAnterior();
        }

        this.consumirFimDeDeclaracao();
        return new Classifique(verbo.linha, lista, campo, decrescente);
    }

    /**
     * Subdivida <origem> em <alvo> [e <alvo>] [sob <item>] [usando <separador>].
     */
    private declaracaoSubdivida(): Subdivida {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `Ex.: "Subdivida os vértices em uns vértices anteriores e uns vértices posteriores." ` +
            `ou "Subdivida a string em um subtexto anterior e um subtexto posterior usando ",".".`;
        const origem = this.expressao(`Esperado o que subdividir após "${verbo.lexema}". ${exemplo}`);

        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.PREPOSIÇÕES) || this.lexemaAtual() !== 'em') {
            throw this.erro(this.simboloAtual(), `Esperado "em" e as partes após o que subdividir. ${exemplo}`);
        }
        this.avancarEDevolverAnterior();

        const alvos = [this.referencia(`Esperada a parte após "em". ${exemplo}`, true)];
        if (this.simboloAtualEConjuncaoSeparadora()) {
            this.avancarEDevolverAnterior();
            alvos.push(this.referencia(`Esperada a segunda parte após "e". ${exemplo}`, true));
        }

        let sob: Construto | undefined;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PREPOSIÇÕES) && this.lexemaAtual() === 'sob') {
            this.avancarEDevolverAnterior();
            sob = this.expressao(`Esperado o item que inicia a segunda parte após "sob".`);
        }

        let separador: Construto | undefined;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) && this.lexemaAtual() === 'usando') {
            this.avancarEDevolverAnterior();
            separador = this.expressao(`Esperado o separador após "usando", como em "usando ","".`);
        }

        this.consumirFimDeDeclaracao();
        return new Subdivida(verbo.linha, origem, alvos, sob, separador);
    }

    /** Obtenha <referência> desde <referência> [(regressivamente)]. */
    private declaracaoObtenha(): Obtenha {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o que obter após "${verbo.lexema}", como em "Obtenha um vértice desde os vértices."`);
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) || this.lexemaAtual() !== 'desde') {
            throw this.erro(
                this.simboloAtual(),
                `Esperado "desde" após "${this.juntarNome(alvo instanceof ReferenciaContexto ? alvo.simbolosNome : alvo.simbolosCampo)}" em "${verbo.lexema}". ` +
                `Ex.: "Obtenha um vértice desde os vértices." Para outros usos de "${verbo.lexema}", crie uma rotina.`
            );
        }
        this.avancarEDevolverAnterior();
        const origem = this.referencia(`Esperada a lista ou o texto após "desde", como em "desde os vértices".`);

        let regressivamente = false;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR) && this.simboloObrigatorio().literal === 'regressivamente') {
            this.avancarEDevolverAnterior();
            regressivamente = true;
        }

        this.consumirFimDeDeclaracao();
        return new Obtenha(verbo.linha, alvo, origem, regressivamente);
    }

    /** Preserve|Isole|Conserve <parâmetro>. */
    private declaracaoPreserve(): Preserve {
        const verbo = this.avancarEDevolverAnterior();
        const referencia = this.referencia(`Esperado o parâmetro a proteger após "${verbo.lexema}", como em "${verbo.lexema} o número."`);
        if (!(referencia instanceof ReferenciaContexto)) {
            throw this.erro(verbo, `"${verbo.lexema}" protege um parâmetro inteiro, e não um campo. Proteja o parâmetro que contém o campo` +
                (referencia.dono instanceof ReferenciaContexto ? `: "${referencia.dono.nome}".` : '.'));
        }
        if (!this.rotinaAtual) {
            throw this.erro(verbo, `"${verbo.lexema}" só pode ser usado dentro de rotinas, para proteger um parâmetro.`);
        }

        const parametros = new Set(this.rotinaAtual.cabecalhos.flatMap(c => c.parametros.map(p => p.nome)));
        if (!parametros.has(referencia.nome)) {
            const lista = [...parametros].map(p => `"${p}"`).join(', ');
            throw this.erro(
                verbo,
                `Apenas parâmetros podem ser protegidos com "${verbo.lexema}", e "${referencia.nome}" não é um parâmetro desta rotina.` +
                (lista ? ` Os parâmetros são: ${lista}.` : ` Esta rotina não tem parâmetros.`)
            );
        }

        this.consumirFimDeDeclaracao();
        return new Preserve(verbo.linha, referencia);
    }

    /** Encontre <alvo> em|na|no <texto> usando <trecho> [(regressivamente)]. */
    private declaracaoEncontre(): Encontre {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `Ex.: "Encontre uma posição na string usando ",".".`;
        const alvo = this.referencia(`Esperado o que recebe a posição após "${verbo.lexema}". ${exemplo}`);

        let texto: Construto;
        const mensagemTexto = `Esperado o texto em que procurar. ${exemplo}`;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.PREPOSIÇÕES) && this.lexemaAtual() === 'em') {
            this.avancarEDevolverAnterior();
            texto = this.expressao(mensagemTexto);
        } else if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['na', 'no', 'nas', 'nos', 'numa', 'num'].includes(this.lexemaAtual())) {
            texto = this.continuarExpressao(this.restoReferencia(this.avancarEDevolverAnterior()), mensagemTexto, false);
        } else {
            throw this.erro(this.simboloAtual(), `Esperado "em", "na" ou "no" e o texto em que procurar. ${exemplo}`);
        }

        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) || this.lexemaAtual() !== 'usando') {
            throw this.erro(this.simboloAtual(), `Esperado "usando" e o trecho a procurar. ${exemplo}`);
        }
        this.avancarEDevolverAnterior();
        const trecho = this.expressao(`Esperado o trecho a procurar após "usando". ${exemplo}`);

        let regressivamente = false;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.QUALIFICADOR) && this.simboloObrigatorio().literal === 'regressivamente') {
            this.avancarEDevolverAnterior();
            regressivamente = true;
        }

        this.consumirFimDeDeclaracao();
        return new Encontre(verbo.linha, alvo, texto, trecho, regressivamente);
    }

    /** Permute <referência> com <referência>. */
    private declaracaoPermute(): Permute {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `Ex.: "Permute o numerador desta fração com o denominador desta fração."`;
        const primeiro = this.referencia(`Esperado o que permutar após "${verbo.lexema}". ${exemplo}`);
        if (!this.simboloAtualECom()) {
            throw this.erro(this.simboloAtual(), `Esperado "com" após o primeiro valor em "${verbo.lexema}". ${exemplo}`);
        }
        this.avancarEDevolverAnterior();
        const segundo = this.referencia(`Esperado o segundo valor após "com". ${exemplo}`);
        this.consumirFimDeDeclaracao();
        return new Permute(verbo.linha, primeiro, segundo);
    }

    /** Destrua <referência>. */
    private declaracaoDestrua(): Destrua {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o que destruir após "${verbo.lexema}", como em "Destrua o vértice."`);
        this.consumirFimDeDeclaracao();
        return new Destrua(verbo.linha, alvo);
    }

    /** Limpe <referência>. */
    private declaracaoLimpe(): Limpe {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o que limpar após "${verbo.lexema}", como em "Limpe a string."`);
        this.consumirFimDeDeclaracao();
        return new Limpe(verbo.linha, alvo);
    }

    /** Esvazie <referência>. */
    private declaracaoEsvazie(): Esvazie {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o que esvaziar após "${verbo.lexema}", como em "Esvazie o elemento."`);
        this.consumirFimDeDeclaracao();
        return new Esvazie(verbo.linha, alvo);
    }

    /** Crie <referência>. */
    private declaracaoCrie(): Crie {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o que criar após "${verbo.lexema}", como em "Crie um vértice."`);
        this.consumirFimDeDeclaracao();
        return new Crie(verbo.linha, alvo);
    }

    /** Acrescente <expressão> para|ao|à|aos|às <referência>. */
    private declaracaoAcrescente(): Acrescente {
        const verbo = this.avancarEDevolverAnterior();
        const valor = this.expressao(`Esperado um valor após "${verbo.lexema}".`);
        const alvo = this.destinoAposPara(
            `Esperado "para", "ao", "à", "aos" ou "às" após o valor em "${verbo.lexema}". Ex.: "Acrescente o vértice aos vértices."`
        );
        this.consumirFimDeDeclaracao();
        return new Acrescente(verbo.linha, valor, alvo);
    }

    /**
     * Insira <expressão> para|ao|à|aos|às <lista> antes de|do|dessa... <item>.
     * Insira <expressão> para|ao|à|aos|às <lista> após|depois de <item>.
     */
    private declaracaoInsira(): Insira {
        const verbo = this.avancarEDevolverAnterior();
        const palavrasDeParadaAnteriores = this.palavrasDeParada;
        // "antes", "após" e "depois" encerram os nomes do item e da lista.
        this.palavrasDeParada = new Set([...palavrasDeParadaAnteriores, 'antes', 'após', 'depois']);
        try {
            const valor = this.expressao(`Esperado o item a inserir após "${verbo.lexema}".`);
            const alvo = this.destinoAposPara(
                `Esperado "para", "ao", "à", "aos" ou "às" após o item em "${verbo.lexema}". ` +
                `Ex.: "Insira o vértice aos vértices após o segundo vértice."`
            );

            const exemplo = `Esperado "antes de" ou "após" e um item da lista, como em "antes do segundo vértice" ou "após o segundo vértice", ` +
                `ou, em textos, uma posição ou um trecho, como em "antes de 3" ou "após "Olá"".`;
            if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) throw this.erro(this.simboloAtual(), exemplo);

            const palavra = this.lexemaAtual();
            let posicao: 'antes' | 'após';
            if (palavra === 'após') {
                this.avancarEDevolverAnterior();
                posicao = 'após';
            } else if (palavra === 'antes' || palavra === 'depois') {
                this.avancarEDevolverAnterior();
                posicao = palavra === 'antes' ? 'antes' : 'após';
            } else {
                throw this.erro(this.simboloAtual(), exemplo);
            }

            const referencia = this.posicaoNoTexto(palavra === 'após')
                ?? (palavra === 'após' ? this.expressao(exemplo) : this.valorAposDe(exemplo));
            this.consumirFimDeDeclaracao();
            return new Insira(verbo.linha, valor, alvo, posicao, referencia);
        } finally {
            this.palavrasDeParada = palavrasDeParadaAnteriores;
        }
    }

    /**
     * Uma posição em um texto escrita por extenso: "antes do caractere 3", "após a posição 5",
     * "antes de o caractere 1". Devolve o número da posição, ou `undefined` se não for o caso.
     */
    private posicaoNoTexto(aposDireto: boolean): Construto | undefined {
        let indice = this.atual;
        const lexemaEm = (i: number) => this.lexemaEm(i);
        if (!aposDireto && lexemaEm(indice) === 'de') indice++;
        const artigos = aposDireto ? ['o', 'a'] : (lexemaEm(this.atual) === 'de' ? ['o', 'a'] : ['do', 'da']);
        if (!artigos.includes(lexemaEm(indice))) return undefined;
        if (!['caractere', 'posição'].includes(lexemaEm(indice + 1))) return undefined;
        if (this.simbolos[indice + 2]?.tipo !== tiposDeSimbolos.NÚMERO) return undefined;

        this.atual = indice + 2;
        return new Literal(this.avancarEDevolverAnterior());
    }

    /**
     * Um valor depois de "de": "de o item", "de 3", "de "Olá"", ou uma referência com a
     * preposição contraída com o artigo ou o pronome: "do item", "da posição mais 1", "dessa página".
     */
    private valorAposDe(mensagemDeErro: string): Construto {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) && this.lexemaAtual() === 'de') {
            this.avancarEDevolverAnterior();
            return this.expressao(mensagemDeErro);
        }

        const contraida = this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) ||
            (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) && contracoesDeDeComArtigo.includes(this.lexemaAtual()));
        if (contraida && /^d/.test(this.lexemaAtual())) {
            return this.continuarExpressao(this.restoReferencia(this.avancarEDevolverAnterior()), mensagemDeErro, false);
        }

        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    /**
     * Remova o primeiro caractere|o último caractere|os caracteres iniciais|os caracteres ignoráveis no início...
     * desde|de|da|do|desta... <texto> [usando <quantidade>].
     */
    private declaracaoRemovaDeTexto(verbo: Simbolo, frase: typeof frasesDeAparar[number]): Apare {
        this.atual += frase.palavras.length;
        const descricao = frase.palavras.join(' ');
        const alvo = this.textoAposDe(`Esperado "desde" e o texto após "${descricao}", como em "Remova ${descricao} desde a string${frase.quantidade === 'usando' ? ' usando 2' : ''}."`);

        let quantidade: Construto | undefined;
        if (frase.quantidade === 'usando') {
            if (this.lexemaAtual() !== 'usando') {
                throw this.erro(this.simboloAtual(), `Esperado "usando" e quantos caracteres remover, como em "Remova ${descricao} desde a string usando 2."`);
            }
            this.avancarEDevolverAnterior();
            quantidade = this.expressao(`Esperado quantos caracteres remover após "usando".`);
        } else if (frase.quantidade !== undefined) {
            quantidade = new Literal(new Simbolo(tiposDeSimbolos.NÚMERO, String(frase.quantidade), frase.quantidade, verbo.linha));
        }

        this.consumirFimDeDeclaracao();
        return new Apare(verbo.linha, alvo, frase.lado, quantidade, frase.caractere);
    }

    /**
     * Processe "<biblioteca>" "<função>" [com|usando <valor> e <valor> ...] [solicitando|retornando|recebendo|obtendo <referência>].
     * Chame a função "<função>" da biblioteca "<biblioteca>" [com|usando ...] [solicitando|retornando ...].
     * Processe <ponteiro> [com|usando ...] [solicitando|retornando ...].
     */
    private declaracaoProcesse(formaChameFuncao: boolean = false): Processe {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = formaChameFuncao
            ? `Ex.: "Chame a função "GetTickCount" da biblioteca "kernel32.dll" solicitando um número."`
            : `Ex.: "Processe "kernel32.dll" "GetTickCount" retornando um número."`;
        const palavrasDeParadaAnteriores = this.palavrasDeParada;
        this.palavrasDeParada = new Set([...palavrasDeParadaAnteriores, ...palavrasDeDevolucao, 'com', 'usando']);
        try {
            let externa: { biblioteca: string, funcao: string } | { ponteiro: Construto };
            if (formaChameFuncao) {
                this.avancarEDevolverAnterior(); // 'a'
                this.avancarEDevolverAnterior(); // 'função' | 'funcao'
                if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.TEXTO)) {
                    throw this.erro(this.simboloAtual(), `Esperado o nome da função, entre aspas, após "Chame a função". ${exemplo}`);
                }
                const funcao = String(this.avancarEDevolverAnterior().literal);
                if (!['da', 'de'].includes(this.lexemaAtual()) || this.lexemaEm(this.atual + 1) !== 'biblioteca') {
                    throw this.erro(this.simboloAtual(), `Esperado "da biblioteca" após o nome da função "${funcao}". ${exemplo}`);
                }
                this.avancarEDevolverAnterior(); // 'da' | 'de'
                this.avancarEDevolverAnterior(); // 'biblioteca'
                if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.TEXTO)) {
                    throw this.erro(this.simboloAtual(), `Esperado o nome da biblioteca, entre aspas, após "da biblioteca". ${exemplo}`);
                }
                const biblioteca = String(this.avancarEDevolverAnterior().literal);
                externa = { biblioteca, funcao };
            } else if (this.verificarTipoSimboloAtual(tiposDeSimbolos.TEXTO)) {
                const biblioteca = String(this.avancarEDevolverAnterior().literal);
                if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.TEXTO)) {
                    throw this.erro(this.simboloAtual(), `Esperado o nome da função, entre aspas, após a biblioteca "${biblioteca}" em "${verbo.lexema}". ${exemplo}`);
                }
                externa = { biblioteca, funcao: String(this.avancarEDevolverAnterior().literal) };
            } else {
                externa = { ponteiro: this.expressao(`Esperado o nome da biblioteca, entre aspas, ou um ponteiro após "${verbo.lexema}". ${exemplo}`) };
            }

            const argumentos: Construto[] = [];
            if (['com', 'usando'].includes(this.lexemaAtual())) {
                const preposicao = this.avancarEDevolverAnterior();
                argumentos.push(this.expressao(`Esperado um argumento após "${preposicao.lexema}" em "${verbo.lexema}".`, true));
                while (this.simboloAtualEConjuncaoSeparadora()) {
                    this.avancarEDevolverAnterior();
                    argumentos.push(this.expressao(`Esperado um argumento após "e" em "${verbo.lexema}".`, true));
                }
            }

            let destino: ReferenciaContexto | AcessoPossessivo | undefined;
            if (palavrasDeDevolucao.includes(this.lexemaAtual())) {
                const devolucao = this.avancarEDevolverAnterior();
                destino = this.referencia(`Esperado o conceito que recebe o resultado após "${devolucao.lexema}", como em "retornando um número".`);
            }

            this.consumirFimDeDeclaracao();
            return new Processe(verbo.linha, externa, argumentos, destino);
        } finally {
            this.palavrasDeParada = palavrasDeParadaAnteriores;
        }
    }

    /**
     * Aloque memória para <referência>.
     * No original, reserva a memória de uma estrutura; aqui, como "Crie", dá ao conceito
     * os valores iniciais do seu tipo.
     */
    private declaracaoAloque(): Crie {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `Ex.: "Aloque memória para o vértice."`;
        if (this.lexemaAtual() !== 'memória') {
            throw this.erro(this.simboloAtual(), `Esperado "memória" após "${verbo.lexema}". ${exemplo}`);
        }
        this.avancarEDevolverAnterior();
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.PARA)) {
            throw this.erro(this.simboloAtual(), `Esperado "para" após "memória" em "${verbo.lexema}". ${exemplo}`);
        }
        this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o conceito após "para" em "${verbo.lexema}". ${exemplo}`);
        this.consumirFimDeDeclaracao();
        return new Crie(verbo.linha, alvo);
    }

    /** Decodifique $<código de máquina em hexadecimal>. */
    private declaracaoDecodifique(): Decodifique {
        const verbo = this.avancarEDevolverAnterior();
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.HEXADECIMAL)) {
            throw this.erro(this.simboloAtual(), `Esperado o código de máquina em hexadecimal após "${verbo.lexema}", como em "Decodifique $C7C001000000."`);
        }
        const codigo = this.avancarEDevolverAnterior().lexema;
        this.consumirFimDeDeclaracao();
        return new Decodifique(verbo.linha, codigo);
    }

    /** Cite <referência>. */
    private declaracaoCite(): Cite {
        const verbo = this.avancarEDevolverAnterior();
        const alvo = this.referencia(`Esperado o texto a citar após "${verbo.lexema}", como em "Cite a string."`);
        this.consumirFimDeDeclaracao();
        return new Cite(verbo.linha, alvo);
    }

    /** Elimine os resíduos em|no|na|de|da|desta... <texto>: remove os caracteres ignoráveis das duas pontas. */
    private declaracaoElimineResiduos(): Apare {
        const verbo = this.avancarEDevolverAnterior();
        this.atual += 2; // "os resíduos"
        const exemplo = `como em "Elimine os resíduos na string."`;
        let alvo: ReferenciaContexto | AcessoPossessivo;
        if (this.lexemaAtual() === 'em') {
            this.avancarEDevolverAnterior();
            alvo = this.referencia(`Esperado o texto após "em", ${exemplo}`);
        } else if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['no', 'na', 'num', 'numa'].includes(this.lexemaAtual())) {
            alvo = this.restoReferencia(this.avancarEDevolverAnterior());
        } else {
            alvo = this.textoAposDe(`Esperado o texto após "os resíduos", ${exemplo}`);
        }
        this.consumirFimDeDeclaracao();
        return new Apare(verbo.linha, alvo, 'ambos');
    }

    /** Uma referência após "desde", "de", "da/do" ou "desta/dessa...": "desde a string", "da string", "dessa string". */
    private textoAposDe(mensagemDeErro: string): ReferenciaContexto | AcessoPossessivo {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) && this.lexemaAtual() === 'desde') {
            this.avancarEDevolverAnterior();
            return this.referencia(mensagemDeErro);
        }
        if (this.lexemaAtual() === 'de') {
            this.avancarEDevolverAnterior();
            return this.referencia(mensagemDeErro);
        }
        if (this.simboloAtualEPossessivo()) {
            this.avancarEDevolverAnterior();
            return this.restoReferencia(null);
        }
        if (contracoesDeDeComArtigo.includes(this.lexemaAtual())) {
            return this.restoReferencia(this.avancarEDevolverAnterior());
        }
        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    /**
     * Substitua [em <texto>] <trecho> [em|no|na <texto>] por|pelo|pela|com|usando <novo> [em|no|na <texto>].
     * Sem um texto onde substituir, "Substitua a string por uma outra string." é uma atribuição,
     * como na biblioteca original.
     */
    private declaracaoSubstitua(): Declaracao {
        const verbo = this.avancarEDevolverAnterior();
        const exemplo = `como em "Substitua "," na string por ";"."`;
        const palavrasDeParadaAnteriores = this.palavrasDeParada;
        // "em", "por", "pelo", "pela", "com" e "usando" encerram os nomes do trecho e do texto.
        this.palavrasDeParada = new Set([...palavrasDeParadaAnteriores, 'em', 'por', 'pelo', 'pela', 'com', 'usando']);
        try {
            const ondeSubstituir = (): ReferenciaContexto | AcessoPossessivo | undefined => {
                if (this.lexemaAtual() === 'em') {
                    this.avancarEDevolverAnterior();
                    return this.referencia(`Esperado o texto onde substituir após "em", ${exemplo}`);
                }
                if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['no', 'na', 'num', 'numa'].includes(this.lexemaAtual())) {
                    return this.restoReferencia(this.avancarEDevolverAnterior());
                }
                return undefined;
            };

            let texto = ondeSubstituir();
            const trecho = this.expressao(`Esperado o trecho a substituir após "${verbo.lexema}", ${exemplo}`);
            let novo: Construto | undefined;
            while (!this.fimDeDeclaracaoAtual()) {
                if (!texto && (texto = ondeSubstituir())) continue;
                if (!novo && ['por', 'com', 'usando'].includes(this.lexemaAtual())) {
                    const preposicao = this.avancarEDevolverAnterior();
                    novo = this.expressao(`Esperado o novo trecho após "${preposicao.lexema}", ${exemplo}`);
                    continue;
                }
                if (!novo && ['pelo', 'pela'].includes(this.lexemaAtual())) {
                    // "pelo separador novo": "por" contraído com o artigo.
                    const contracao = this.avancarEDevolverAnterior();
                    novo = this.continuarExpressao(this.restoReferencia(contracao), `Esperado o novo trecho após "${contracao.lexema}", ${exemplo}`, false);
                    continue;
                }
                throw this.erro(this.simboloAtual(), novo
                    ? `Esperado "em", "no" ou "na" e o texto onde substituir, ${exemplo}`
                    : `Esperado "por" e o novo trecho, ${exemplo}`);
            }

            if (!novo) throw this.erro(this.simboloAtual(), `Esperado "por" e o novo trecho, ${exemplo}`);
            this.consumirFimDeDeclaracao();
            if (texto) return new Substitua(verbo.linha, texto, trecho, novo);

            if (trecho instanceof ReferenciaContexto || trecho instanceof AcessoPossessivo) {
                return new Atribua(verbo.linha, novo, trecho);
            }
            throw this.erro(verbo, `Diga em que texto substituir, ${exemplo}`);
        } finally {
            this.palavrasDeParada = palavrasDeParadaAnteriores;
        }
    }

    /** Se a declaração atual termina com "maiúsculas" ou "minúsculas", como em "Mude a string para maiúsculas." */
    private terminaComCaixaDeLetras(): boolean {
        let indice = this.atual;
        while (indice < this.simbolos.length && ![tiposDeSimbolos.PONTO, tiposDeSimbolos.PONTO_E_VÍRGULA].includes(this.simbolos[indice].tipo)) {
            indice++;
        }
        return ['maiúsculas', 'minúsculas'].includes(this.simbolos[indice - 1]?.lexema.toLowerCase());
    }

    /**
     * Uppercase|Lowercase|Capitalize <referência>.
     * Coloque|Deixe|Ponha <alvo> em [letras] maiúsculas|minúsculas.
     * Altere|Mude|Modifique <alvo> para [letras] maiúsculas|minúsculas.
     * O alvo pode ser "a primeira letra de/da/desta <referência>".
     */
    private declaracaoAltereLetras(): AltereLetras {
        const verbo = this.avancarEDevolverAnterior();
        const nomeDoVerbo = verbo.lexema.toLowerCase();
        const exemplo = verbosComEm.includes(nomeDoVerbo) ? `"${verbo.lexema} a string em maiúsculas."` : `"${verbo.lexema} a string para maiúsculas."`;

        let apenasPrimeiraLetra = false;
        let alvo: ReferenciaContexto | AcessoPossessivo;
        const [artigo, primeira, letra] = [0, 1, 2].map(i => this.simbolos[this.atual + i]?.lexema.toLowerCase());
        if (artigo === 'a' && primeira === 'primeira' && letra === 'letra') {
            // "a primeira letra da string", "a primeira letra desta string", "a primeira letra de uma string".
            this.atual += 3;
            apenasPrimeiraLetra = true;
            const mensagem = `Esperado de que texto é a primeira letra, como em "a primeira letra da string".`;
            if (this.simboloAtualEPossessivo()) {
                this.avancarEDevolverAnterior();
                alvo = this.restoReferencia(null);
            } else if (this.lexemaAtual() === 'de') {
                this.avancarEDevolverAnterior();
                alvo = this.referencia(mensagem);
            } else if (contracoesDeDeComArtigo.includes(this.lexemaAtual())) {
                alvo = this.restoReferencia(this.avancarEDevolverAnterior());
            } else {
                throw this.erro(this.simboloAtual(), mensagem);
            }
        } else {
            alvo = this.referencia(`Esperado o texto a converter após "${verbo.lexema}", como em ${nomeDoVerbo in verbosDeLetras ? `"${verbo.lexema} o texto."` : exemplo}`);
        }

        let caixa: 'maiúsculas' | 'minúsculas';
        if (nomeDoVerbo in verbosDeLetras) {
            caixa = verbosDeLetras[nomeDoVerbo].caixa;
            apenasPrimeiraLetra = apenasPrimeiraLetra || verbosDeLetras[nomeDoVerbo].apenasPrimeiraLetra;
        } else {
            const preposicao = verbosComEm.includes(nomeDoVerbo) ? 'em' : 'para';
            this.consumirLexema(preposicao, `Esperado "${preposicao}" após o texto, como em ${exemplo}`);
            if (this.lexemaAtual() === 'letras') this.avancarEDevolverAnterior();
            const simboloCaixa = this.simboloAtual();
            const lexemaCaixa = simboloCaixa?.lexema.toLowerCase();
            if (lexemaCaixa !== 'maiúsculas' && lexemaCaixa !== 'minúsculas') {
                throw this.erro(simboloCaixa, `Esperado "maiúsculas" ou "minúsculas", como em ${exemplo}`);
            }
            this.avancarEDevolverAnterior();
            caixa = lexemaCaixa;
        }

        this.consumirFimDeDeclaracao();
        return new AltereLetras(verbo.linha, alvo, caixa, apenasPrimeiraLetra);
    }

    /** Anteponha <expressão> para|ao|à|aos|às <referência>. */
    private declaracaoAnteponha(): Anteponha {
        const verbo = this.avancarEDevolverAnterior();
        const valor = this.expressao(`Esperado um valor após "${verbo.lexema}".`);
        const alvo = this.destinoAposPara(
            `Esperado "para", "ao", "à", "aos" ou "às" após o valor em "${verbo.lexema}". Ex.: "Anteponha "-" para a string."`
        );
        this.consumirFimDeDeclaracao();
        return new Anteponha(verbo.linha, valor, alvo);
    }

    /** Remova <expressão> desde <referência>. */
    private declaracaoRemova(): Remova | Apare | RemovaAspas {
        const verbo = this.avancarEDevolverAnterior();
        const frase = frasesDeAparar.find(f => f.palavras.every((palavra, i) => this.lexemaEm(this.atual + i) === palavra));
        if (frase) return this.declaracaoRemovaDeTexto(verbo, frase);
        if (this.lexemaAtual() === 'as' && this.lexemaEm(this.atual + 1) === 'aspas') {
            // "Remova as aspas da string."
            this.atual += 2;
            const alvo = this.textoAposDe(`Esperado de que texto remover as aspas, como em "Remova as aspas da string."`);
            this.consumirFimDeDeclaracao();
            return new RemovaAspas(verbo.linha, alvo);
        }

        const item = this.expressao(`Esperado o item a remover após "${verbo.lexema}".`);
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) || this.lexemaAtual() !== 'desde') {
            throw this.erro(this.simboloAtual(), `Esperado "desde" após o item em "${verbo.lexema}". Ex.: "Remova o vértice desde os vértices."`);
        }
        this.avancarEDevolverAnterior();
        const lista = this.referencia(`Esperada a lista após "desde", como em "desde os vértices".`);
        this.consumirFimDeDeclaracao();
        return new Remova(verbo.linha, item, lista);
    }

    private resolverDeclaracao(): Declaracao {
        if (this.tamanhoInicioCabecalho(this.atual)) {
            return this.declaracaoRotina();
        }

        const verbo = this.lexemaEm(this.atual);
        if (this.cabecalhos.some(c => !c.rotina.eFuncao && c.unidades[0].tipo === 'palavra' && normalizarPalavra(c.unidades[0].lexema) === normalizarPalavra(verbo))) {
            const inicio = this.atual;
            const chamada = this.tentarChamada();
            if (chamada) {
                chamada.alternativa = this.alternativaNativa(inicio, verbo);
                return chamada;
            }
        }

        return this.declaracaoNativa(verbo);
    }

    /**
     * Uma frase que corresponde a uma rotina pode também ser um comando da linguagem:
     * "Acrescente o vértice para os vértices deste polígono." corresponde tanto a
     * "acrescente um número para um polígono" quanto ao comando "Acrescente".
     * O comando é guardado para ser executado se nenhuma rotina aceitar os tipos dos argumentos.
     */
    private alternativaNativa(inicio: number, verbo: string): Declaracao | undefined {
        if (!['converta', 'crie', 'acrescente', 'anteponha', 'remova', 'insira', 'esvazie', 'limpe', 'destrua', 'desaloque', 'deallocate', 'obtenha', 'classifique', 'subdivida', 'encontre', 'permute', 'uppercase', 'lowercase', 'capitalize', 'substitua', 'elimine', 'cite', ...verbosComEm, ...verbosComPara, 'adicione', 'subtraia', 'multiplique', 'divida', 'atribua'].includes(verbo)) {
            return undefined;
        }

        const fim = this.atual;
        const terminador = this.ultimoTerminador;
        this.atual = inicio;
        try {
            const declaracao = this.declaracaoNativa(verbo);
            return this.atual === fim ? declaracao : undefined;
        } catch {
            return undefined;
        } finally {
            this.atual = fim;
            this.ultimoTerminador = terminador;
        }
    }

    private declaracaoNativa(verbo: string): Declaracao {
        switch (this.simbolos[this.atual].tipo) {
            case tiposDeSimbolos.ATRIBUA:
                return this.declaracaoAtribua();
            case tiposDeSimbolos.CONVERTA:
                return this.declaracaoConverta();
            case tiposDeSimbolos.ESCREVA:
                return this.declaracaoEscreva();
            case tiposDeSimbolos.ARTIGOS_DEFINIDOS:
                return this.declaracaoGlobal();
            case tiposDeSimbolos.ARTIGOS_INDEFINIDOS:
                return this.declaracaoDefinicaoTipo();
            case tiposDeSimbolos.SE:
                return this.declaracaoSe();
            case tiposDeSimbolos.ADICIONE:
            case tiposDeSimbolos.SUBTRAIA:
            case tiposDeSimbolos.MULTIPLIQUE:
            case tiposDeSimbolos.DIVIDA:
                return this.declaracaoOperacaoAritmetica();
            case tiposDeSimbolos.ITERE:
            case tiposDeSimbolos.REITERE:
            case tiposDeSimbolos.PARE:
            case tiposDeSimbolos.RETORNE:
                return this.declaracaoControleFluxo();
            case tiposDeSimbolos.DIGA:
                return this.declaracaoDiga();
            case tiposDeSimbolos.IDENTIFICADOR:
                if (verbo === 'crie') return this.declaracaoCrie();
                if (verbo === 'acrescente') return this.declaracaoAcrescente();
                if (verbo === 'anteponha') return this.declaracaoAnteponha();
                if (verbo === 'remova') return this.declaracaoRemova();
                if (verbo === 'insira') return this.declaracaoInsira();
                if (verbo === 'esvazie') return this.declaracaoEsvazie();
                if (verbo === 'limpe') return this.declaracaoLimpe();
                if (['destrua', 'desaloque', 'deallocate'].includes(verbo)) return this.declaracaoDestrua();
                if (verbo === 'obtenha') return this.declaracaoObtenha();
                if (verbo === 'classifique') return this.declaracaoClassifique();
                if (verbo === 'subdivida') return this.declaracaoSubdivida();
                if (verbo === 'encontre') return this.declaracaoEncontre();
                if (verbo === 'permute') return this.declaracaoPermute();
                if (verbo in verbosDeLetras) return this.declaracaoAltereLetras();
                if (verbo === 'substitua') return this.declaracaoSubstitua();
                if (verbo === 'cite') return this.declaracaoCite();
                if (verbo === 'processe') return this.declaracaoProcesse();
                if (verbo === 'chame' && this.lexemaEm(this.atual + 1) === 'a' && ['função', 'funcao'].includes(this.lexemaEm(this.atual + 2))) {
                    return this.declaracaoProcesse(true);
                }
                if (verbo === 'decodifique') return this.declaracaoDecodifique();
                if (verbo === 'aloque') return this.declaracaoAloque();
                if (verbo === 'elimine' && this.lexemaEm(this.atual + 1) === 'os' && this.lexemaEm(this.atual + 2) === 'resíduos') {
                    return this.declaracaoElimineResiduos();
                }
                if ([...verbosComEm, ...verbosComPara].includes(verbo) && this.terminaComCaixaDeLetras()) {
                    return this.declaracaoAltereLetras();
                }
                if (verbosDeProtecao.includes(verbo)) return this.declaracaoPreserve();
                throw this.erro(
                    this.simbolos[this.atual],
                    `Declaração não reconhecida iniciada por "${this.simbolos[this.atual].lexema}": ` +
                    `nenhuma rotina corresponde a "${this.textoAteOFimDaDeclaracao()}". ` +
                    `Para criar uma, use "Rotina para que se ${verbo} ...:".`
                );
            default:
                throw this.erro(this.simbolos[this.atual], `Declaração não reconhecida iniciada por "${this.simbolos[this.atual].lexema}".`);
        }
    }

    /**
     * O ponto de entrada para a avaliação sintática.
     * @param simbolos Um vetor de símbolos montada pelo Lexador.
     * @returns Um vetor de declarações de alto nível.
     */
    analisar(simbolos: Simbolo[]) {
        this.recuperarErros = false;
        return this.analisarSimbolos(simbolos);
    }

    /**
     * Avalia os símbolos sem parar na primeira falha. Cada declaração de alto nível
     * que falhar é descartada e a análise segue na próxima linha sem indentação.
     * Ao final, `erros` contém uma falha por declaração descartada.
     * @param simbolos Um vetor de símbolos montada pelo Lexador.
     * @returns As declarações de alto nível que puderam ser lidas.
     */
    analisarComRecuperacao(simbolos: Simbolo[]): Declaracao[] {
        this.recuperarErros = true;
        try {
            const declaracoes = this.analisarSimbolos(simbolos);
            this.erros = this.falhas;
            return declaracoes;
        } finally {
            this.recuperarErros = false;
        }
    }

    /**
     * Guarda a falha de uma declaração em modo de recuperação.
     * Erros que não são do avaliador viram um erro no símbolo onde a declaração começou.
     */
    private registrarFalha(erro: unknown, inicio: number): void {
        this.falhas.push(erro instanceof ErroAvaliadorSintatico
            ? erro
            : new ErroAvaliadorSintatico(this.simbolos[inicio], erro instanceof Error ? erro.message : String(erro)));
    }

    /**
     * Avança pelo menos um símbolo e depois até o próximo símbolo da coluna 0,
     * onde começa a próxima declaração de alto nível, ou até um cabeçalho de rotina.
     * Com a rotina principal, como os corpos não terminam na indentação, avança até o próximo
     * cabeçalho, definição de tipo ou variável global no início de uma linha.
     */
    private sincronizar(): void {
        this.atual++;
        while (this.atual < this.simbolos.length && !this.inicioDeDeclaracaoDeAltoNivel(this.atual)) {
            this.atual++;
        }
    }

    /**
     * Verifica se uma declaração de alto nível pode começar no símbolo do índice.
     * @param indice O índice do símbolo.
     * @returns Verdadeiro se o símbolo inicia um cabeçalho ou, sem rotina principal, está na coluna 0;
     * com ela, se inicia uma definição de tipo ou variável global na coluna 0.
     */
    private inicioDeDeclaracaoDeAltoNivel(indice: number): boolean {
        const simbolo = this.simbolos[indice];
        if (this.tamanhoInicioCabecalho(indice)) return true;
        if (simbolo.coluna !== 0) return false;
        return !this.rotinaPrincipal || simbolo.tipo === tiposDeSimbolos.ARTIGOS_DEFINIDOS || simbolo.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS;
    }

    private analisarSimbolos(simbolos: Simbolo[]): Declaracao[] {
        this.erros = [];
        this.falhas = [];
        this.cabecalhosInvalidos = new Set();
        this.atual = 0;

        this.simbolos = simbolos || [];
        this.rotinaAtual = null;
        this.palavrasDeParada = new Set();
        this.globaisDeclaradas = new Map();
        let declaracoes: Declaracao[] = [];

        this.reclassificarPalavrasEmNomes();
        this.coletarTipos();
        this.coletarRotinas();

        while (this.atual < this.simbolos.length) {
            if (!this.recuperarErros) {
                declaracoes.push(this.resolverDeclaracao());
                continue;
            }

            const inicio = this.atual;
            if (this.cabecalhosInvalidos.has(inicio)) {
                this.sincronizar();
                continue;
            }

            try {
                declaracoes.push(this.resolverDeclaracao());
            } catch (erro) {
                this.registrarFalha(erro, inicio);
                this.rotinaAtual = null;
                this.palavrasDeParada = new Set();
                this.atual = Math.max(this.atual, inicio);
                this.sincronizar();
            }
        }

        return declaracoes;
    }

    /**
     * Retorna o catálogo de rotinas indexado durante a última análise sintática.
     */
    obterCatalogoRotinas(): CatalogoRotinas {
        return this.catalogoRotinas;
    }
}
