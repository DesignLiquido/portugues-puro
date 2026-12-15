import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Binario, OperadorAritmetico } from "../construtos/binario";
import { Condicao, OperadorCondicao } from "../construtos/condicao";
import { Construto } from "../construtos/construto";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Unario } from "../construtos/unario";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Converta } from "../declaracoes/converta";
import { Declaracao } from "../declaracoes/declaracao";
import { Escreva } from "../declaracoes/escreva";
import { CampoEstrutura, Estrutura } from "../declaracoes/estrutura";
import { OperacaoAritmetica } from "../declaracoes/operacao-aritmetica";
import { Se } from "../declaracoes/se";
import { Simbolo } from "../simbolo";
import { ErroAvaliadorSintatico } from "./erro-avaliador-sintatico";

import tiposDeSimbolos from "../tipos-de-simbolos";

/**
 * Contrações que indicam posse: "a largura DESTA caixa".
 * "do", "da", "de" não estão aqui porque fazem parte de nomes compostos,
 * como em "cursor da coluna" ou "caixa de texto".
 */
const possessivos = ['desta', 'deste', 'destas', 'destes', 'dessa', 'desse', 'dessas', 'desses'];

const artigosEPronomes = [
    tiposDeSimbolos.ARTIGOS_DEFINIDOS,
    tiposDeSimbolos.ARTIGOS_INDEFINIDOS,
    tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA
];

/** Símbolos que podem iniciar um valor: "e" antes deles separa dois valores ou dois campos. */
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
    tiposDeSimbolos.RETORNE
];

export class AvaliadorSintatico {
    simbolos: Simbolo[];
    erros: ErroAvaliadorSintatico[];

    atual: number;
    /** O tipo do símbolo que encerrou a última declaração: PONTO ou PONTO_E_VÍRGULA. */
    private ultimoTerminador: string | undefined;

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

    private verificarSeSimboloAtualEIgualA(...argumentos: string[]): boolean { // Verifica se o tipo do símbolo atual é igual a algum dos tipos passados como argumento
        for (let i = 0; i < argumentos.length; i++) {
            const tipoAtual = argumentos[i];
            if (this.verificarTipoSimboloAtual(tipoAtual)) {
                this.avancarEDevolverAnterior();
                return true;
            }
        }

        return false;
    }

    private avancarEDevolverAnterior(): Simbolo { // Avança o ponteiro de leitura e devolve o símbolo anterior
        if (this.atual < this.simbolos.length) this.atual += 1;
        return this.simbolos[this.atual - 1];
    }

    private consumir(tipo: string, mensagemDeErro: string): Simbolo { // Verifica se o tipo do símbolo atual é igual ao tipo passado como argumento.
        if (this.verificarTipoSimboloAtual(tipo)) return this.avancarEDevolverAnterior(); // Se for, avança o ponteiro de leitura e devolve o símbolo anterior.
        throw this.erro(this.simboloAtual(), mensagemDeErro); // Se não for, lança uma exceção.
    }

    private consumirUmDe(tipos: string[], mensagemDeErro: string): Simbolo { // Como `consumir`, mas aceita qualquer um dos tipos passados como argumento.
        for (const tipo of tipos) {
            if (this.verificarTipoSimboloAtual(tipo)) return this.avancarEDevolverAnterior();
        }

        throw this.erro(this.simboloAtual(), mensagemDeErro);
    }

    private lexemaAtual(): string {
        return (this.simboloAtual()?.lexema ?? '').toLowerCase();
    }

    private simboloAtualEPossessivo(): boolean {
        return this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) &&
            possessivos.includes(this.lexemaAtual());
    }

    private simboloAtualEDenominado(): boolean {
        return this.verificarTipoSimboloAtual(tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES) &&
            this.lexemaAtual().startsWith('denominad');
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
        return seguinte !== undefined && iniciosDeValor.includes(seguinte.tipo);
    }

    /**
     * Verifica se o símbolo atual é um operador aritmético em posição de operador,
     * isto é, seguido de um valor: "o número MAIS 1", "a largura DIVIDIDA POR 2".
     * Assim, "mais", "menos" e "vezes" ainda podem fazer parte de nomes,
     * como em "a quantidade de vezes".
     * @returns O operador e a quantidade de símbolos que ele ocupa, ou `undefined`.
     */
    private operadorAritmeticoAtual(): { operador: OperadorAritmetico, simbolos: number } | undefined {
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) return undefined;

        const lexema = this.lexemaAtual();
        const seguinte = this.simboloSeguinte();

        if (lexema in operadoresDeUmaPalavra && seguinte !== undefined && iniciosDeValor.includes(seguinte.tipo)) {
            return { operador: operadoresDeUmaPalavra[lexema], simbolos: 1 };
        }

        if (['dividido', 'dividida', 'divididos', 'divididas'].includes(lexema) && seguinte?.lexema.toLowerCase() === 'por') {
            return { operador: 'dividido por', simbolos: 2 };
        }

        return undefined;
    }

    /**
     * Lê um nome composto por uma ou mais palavras: "número", "coordenada X",
     * "cursor da coluna", "caixa de texto".
     * @param pararEmConjuncao Em listas de campos, para a leitura no "e" que antecede o próximo campo.
     */
    private nomeComposto(pararEmConjuncao: boolean = false): Simbolo[] {
        const palavras: Simbolo[] = [];
        while (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) {
            if (pararEmConjuncao && this.simboloAtualEConjuncaoSeparadora()) break;
            if (this.operadorAritmeticoAtual()) break;
            palavras.push(this.avancarEDevolverAnterior());
        }

        return palavras;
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
    private consumirFimDeDeclaracao(): Simbolo {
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
        return this.verificarTipoSimboloAtualEUmDe(iniciosDeValor);
    }

    /**
     * Um termo de uma expressão: literal, "sim"/"não", referência ao contexto,
     * ou qualquer um destes precedido do sinal negativo.
     */
    private termo(mensagemDeErro: string, pararEmConjuncao: boolean): Construto {
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.SUBTRAÇÃO)) {
            const sinal = this.avancarEDevolverAnterior();
            return new Unario(sinal.linha, this.termo(mensagemDeErro, pararEmConjuncao));
        }

        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.NÚMERO, tiposDeSimbolos.TEXTO, tiposDeSimbolos.HEXADECIMAL])) {
            return new Literal(this.avancarEDevolverAnterior());
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS)) {
            return this.literalLogico();
        }

        return this.referencia(mensagemDeErro, pararEmConjuncao);
    }

    /**
     * Uma expressão: termos ligados por "mais", "menos", "vezes" e "dividido por",
     * avaliados da esquerda para a direita, sem precedência, como em Plain English.
     */
    private expressao(mensagemDeErro: string, pararEmConjuncao: boolean = false): Construto {
        return this.continuarExpressao(this.termo(mensagemDeErro, pararEmConjuncao), mensagemDeErro, pararEmConjuncao);
    }

    private continuarExpressao(esquerda: Construto, mensagemDeErro: string, pararEmConjuncao: boolean): Construto {
        let operador = this.operadorAritmeticoAtual();
        while (operador) {
            const simboloOperador = this.simboloAtual();
            this.atual += operador.simbolos;
            const direita = this.termo(`Esperado um valor após "${simboloOperador.lexema}".`, pararEmConjuncao);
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

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.CONTRAÇÕES) && ['ao', 'à', 'aos', 'às'].includes(this.lexemaAtual())) {
            return this.restoReferencia(this.avancarEDevolverAnterior());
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

        if (!this.simboloAtualIniciaValor()) {
            throw this.erro(this.simboloAtual(), `Esperado um literal ou uma referência ao contexto após "Atribua".`);
        }
        const valor = this.expressao(`Esperado um literal ou uma referência ao contexto após "Atribua".`);

        // Atribua 123 para um número.
        // Atribua 456 para o número. -> reatribuição do valor da variável local número.
        // Atribua 456 ao número. -> o mesmo, com "ao" no lugar de "para o".
        // Atribua 10 à largura desta caixa. -> atribuição a um campo de estrutura.
        const alvo = this.destinoAposPara(
            `Esperado "para", "ao" ou "à" após o valor em "Atribua". Ex.: "Atribua 1 para um número." ou "Atribua 1 ao número."`
        );

        this.consumirFimDeDeclaracao();

        return new Atribua(simboloInicial.linha, valor, alvo);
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
            const campos = this.camposEstrutura();
            this.consumir(tiposDeSimbolos.PONTO, `Esperado ponto final após os campos de "${this.juntarNome(nome)}".`);
            return new Estrutura(simboloInicial.linha, this.juntarNome(nome), nomeBase, campos);
        }

        if (nomeBase === 'estrutura') {
            throw this.erro(this.simboloAtual(), `Esperado "com" e uma lista de campos após "estrutura".`);
        }

        this.consumir(tiposDeSimbolos.PONTO, `Esperado um símbolo do grupo 'PONTO' após "${nomeBase}".`);

        return new Axioma(simboloInicial.linha, this.juntarNome(nome), nomeBase);
    }

    /**
     * Campos separados por vírgulas e pela conjunção "e":
     * "um X, um Y e uma altura", "um X, um Y, e uma altura".
     */
    private camposEstrutura(): CampoEstrutura[] {
        const campos: CampoEstrutura[] = [this.campoEstrutura()];

        while (true) {
            if (this.verificarTipoSimboloAtual(tiposDeSimbolos.VÍRGULA)) {
                this.avancarEDevolverAnterior();
                if (this.simboloAtualEConjuncaoSeparadora()) this.avancarEDevolverAnterior();
            } else if (this.simboloAtualEConjuncaoSeparadora()) {
                this.avancarEDevolverAnterior();
            } else {
                break;
            }

            campos.push(this.campoEstrutura());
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

        const palavras = this.nomeCompostoObrigatorio(`Esperado o nome do campo de estrutura.`, true);

        if (this.simboloAtualEDenominado()) {
            const simboloDenominado = this.avancarEDevolverAnterior();
            const nome = this.nomeCompostoObrigatorio(`Esperado um nome após "${simboloDenominado.lexema}".`, true);
            return { nome: this.juntarNome(nome), tipo: this.juntarNome(palavras), quantidade };
        }

        return { nome: this.juntarNome(palavras), quantidade };
    }

    private declaracaoConverta(): Converta {
        const simboloConverta = this.avancarEDevolverAnterior();

        let construtoArgumento: Construto;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.TEXTO)) {
            construtoArgumento = new Literal(this.avancarEDevolverAnterior());
        } else if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA])) {
            construtoArgumento = this.referencia(`Esperado ou um literal de texto, ou uma referência ao contexto, após "Converta".`);
        } else {
            throw this.erro(this.simboloAtual(), `Esperado ou um literal de texto, ou uma referência ao contexto, após "Converta".`);
        }

        this.consumir(tiposDeSimbolos.PARA, `Esperado palavra-chave "para" após definição de alvo da conversão, em instrução "Converta".`);
        this.consumir(tiposDeSimbolos.ARTIGOS_INDEFINIDOS, `Esperado artigo indefinido ("um" ou "uma") após palavra-chave "para" em instrução "Converta".`);

        // TODO: Testar identificador?
        let tipoConversão;
        let especialidade;
        switch (this.lexemaAtual()) {
            case "número":
                const simboloTipoConversão = this.avancarEDevolverAnterior();
                tipoConversão = simboloTipoConversão.lexema;
                if (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) {
                    switch (this.lexemaAtual()) {
                        case "decimal":
                            this.avancarEDevolverAnterior();
                            especialidade = "decimal";
                            break;
                        default:
                            throw this.erro(this.simboloAtual(), `Tipo de dados inválido para especialidade de número: ${this.lexemaAtual()}.`);
                    }
                }
        }

        this.consumirFimDeDeclaracao();

        return new Converta(
            simboloConverta.linha,
            construtoArgumento,
            tipoConversão,
            especialidade
        );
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

        this.consumirFimDeDeclaracao();

        return new Escreva(simboloEscreva.linha, [construtoArgumento]);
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
    private condicao(): Condicao {
        const linha = this.simboloAtual()?.linha;
        const esquerda = this.valorCondicao();

        let negada = false;
        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS) && this.lexemaAtual() === 'não') {
            this.avancarEDevolverAnterior();
            negada = true;
        }

        this.consumir(tiposDeSimbolos.VERBOS, `Esperado um verbo na condição, como "for" ou "estiver".`);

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
                this.consumirLexema('branco', `Esperado "branco" após "em".`);
                return new Condicao(linha, esquerda, 'vazio', negada);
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

            corpo.push(this.resolverDeclaracao());
        } while (this.ultimoTerminador !== tiposDeSimbolos.PONTO);

        return new Se(simboloSe.linha, condicao, corpo);
    }

    private declaracaoControleFluxo(): Declaracao {
        const simbolo = this.avancarEDevolverAnterior();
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

    private resolverDeclaracao(): Declaracao {
        switch (this.simbolos[this.atual].tipo) {
            case tiposDeSimbolos.ATRIBUA:
                return this.declaracaoAtribua();
            case tiposDeSimbolos.CONVERTA:
                return this.declaracaoConverta();
            case tiposDeSimbolos.ESCREVA:
                return this.declaracaoEscreva();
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
        this.erros = [];
        this.atual = 0;

        this.simbolos = simbolos || [];
        let declaracoes: Declaracao[] = [];

        while (this.atual < this.simbolos.length) {
            declaracoes.push(this.resolverDeclaracao());
        }

        return declaracoes;
    }
}
