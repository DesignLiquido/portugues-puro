import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Converta } from "../declaracoes/converta";
import { Declaracao } from "../declaracoes/declaracao";
import { Escreva } from "../declaracoes/escreva";
import { CampoEstrutura, Estrutura } from "../declaracoes/estrutura";
import { Simbolo } from "../simbolo";
import tiposDeSimbolos from "../tipos-de-simbolos";
import { ErroAvaliadorSintatico } from "./erro-avaliador-sintatico";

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

export class AvaliadorSintatico {
    simbolos: Simbolo[];
    erros: ErroAvaliadorSintatico[];

    atual: number;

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
     * A conjunção "e" separa campos de estrutura quando é seguida por um
     * novo campo: "uma largura e uma altura", "um nome e 8 bytes".
     */
    private simboloAtualEConjuncaoEntreCampos(): boolean {
        if (!this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR) || this.lexemaAtual() !== 'e') {
            return false;
        }

        const seguinte = this.simboloSeguinte();
        return seguinte !== undefined && (
            seguinte.tipo === tiposDeSimbolos.ARTIGOS_INDEFINIDOS ||
            seguinte.tipo === tiposDeSimbolos.NÚMERO
        );
    }

    /**
     * Lê um nome composto por uma ou mais palavras: "número", "coordenada X",
     * "cursor da coluna", "caixa de texto".
     * @param pararEmConjuncao Em listas de campos, para a leitura no "e" que antecede o próximo campo.
     */
    private nomeComposto(pararEmConjuncao: boolean = false): Simbolo[] {
        const palavras: Simbolo[] = [];
        while (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) {
            if (pararEmConjuncao && this.simboloAtualEConjuncaoEntreCampos()) break;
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
    private referencia(mensagemDeErro: string): ReferenciaContexto | AcessoPossessivo {
        const artigo = this.consumirUmDe(artigosEPronomes, mensagemDeErro);
        return this.restoReferencia(artigo);
    }

    /**
     * O restante de uma referência, depois do artigo (se houver).
     * Possessivos são lidos recursivamente, de forma que
     * "o cursor desta seleção desta caixa" resulta em
     * AcessoPossessivo("cursor", AcessoPossessivo("seleção", ReferenciaContexto("caixa"))).
     */
    private restoReferencia(artigo: Simbolo | null): ReferenciaContexto | AcessoPossessivo {
        const palavras = this.nomeCompostoObrigatorio(
            artigo ? `Esperado um nome após "${artigo.lexema}".` : `Esperado um nome após possessivo.`
        );
        const linha = palavras[0].linha;

        if (this.simboloAtualEPossessivo()) {
            this.avancarEDevolverAnterior();
            const dono = this.restoReferencia(null);
            return new AcessoPossessivo(linha, artigo, palavras, dono);
        }

        if (this.simboloAtualEDenominado()) {
            const simboloDenominado = this.avancarEDevolverAnterior();
            const nome = this.nomeCompostoObrigatorio(`Esperado um nome após "${simboloDenominado.lexema}".`);
            return new ReferenciaContexto(linha, artigo, nome, this.juntarNome(palavras));
        }

        return new ReferenciaContexto(linha, artigo, palavras);
    }

    private declaracaoAtribua(): Atribua {
        const simboloInicial = this.avancarEDevolverAnterior();

        let valor: Construto;
        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.HEXADECIMAL, tiposDeSimbolos.NÚMERO, tiposDeSimbolos.TEXTO])) {
            valor = new Literal(this.avancarEDevolverAnterior());
        } else if (this.verificarTipoSimboloAtualEUmDe(artigosEPronomes)) {
            valor = this.referencia(`Esperado um literal ou uma referência ao contexto após "Atribua".`);
        } else {
            throw this.erro(this.simboloAtual(), `Esperado um literal ou uma referência ao contexto após "Atribua".`);
        }

        this.consumir(tiposDeSimbolos.PARA, `Esperado um símbolo do grupo 'PARA' após literal ou identificador em declaração "Atribua".`);
        // Atribua 123 para um número.
        // Atribua 456 para o número. -> reatribuição do valor da variável local número.
        // Atribua 10 para a largura desta caixa. -> atribuição a um campo de estrutura.
        const alvo = this.referencia(`Esperado um símbolo do grupo 'ARTIGOS' após "para" em declaração "Atribua".`);

        this.consumir(tiposDeSimbolos.PONTO, "Esperado ponto final para finalizar expressão.");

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
                if (this.simboloAtualEConjuncaoEntreCampos()) this.avancarEDevolverAnterior();
            } else if (this.simboloAtualEConjuncaoEntreCampos()) {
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

        this.consumir(tiposDeSimbolos.PONTO, `Esperado um símbolo do grupo 'PONTO' após tipo para conversão em instrução "Converta".`);

        return new Converta(
            simboloConverta.linha,
            construtoArgumento,
            tipoConversão,
            especialidade
        );
    }

    private declaracaoEscreva(): Escreva {
        const simboloEscreva = this.avancarEDevolverAnterior();

        let construtoArgumento: Construto;
        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.TEXTO, tiposDeSimbolos.NÚMERO])) {
            construtoArgumento = new Literal(this.avancarEDevolverAnterior());
        } else if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA])) {
            construtoArgumento = this.referencia(`Esperado ou um literal de texto, ou uma referência ao contexto, após "Escreva".`);
        } else {
            throw this.erro(this.simboloAtual(), `Esperado ou um literal de texto, ou uma referência ao contexto, após "Escreva".`);
        }

        this.consumir(tiposDeSimbolos.PONTO, "Esperado ponto final para finalizar expressão.");

        return new Escreva(simboloEscreva.linha, [construtoArgumento]);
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
