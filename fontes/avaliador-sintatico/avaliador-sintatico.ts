import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Condicao, OperadorCondicao } from "../construtos/condicao";
import { Construto } from "../construtos/construto";
import { Literal } from "../construtos/literal";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { Atribua } from "../declaracoes/atribua";
import { Axioma } from "../declaracoes/axioma";
import { Itere, Pare, Reitere, Retorne } from "../declaracoes/controle-fluxo";
import { Converta } from "../declaracoes/converta";
import { Declaracao } from "../declaracoes/declaracao";
import { Escreva } from "../declaracoes/escreva";
import { CampoEstrutura, Estrutura } from "../declaracoes/estrutura";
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
    tiposDeSimbolos.LÓGICOS
];

/** Declarações permitidas no corpo de um "Se". */
const declaracoesPermitidasEmCondicao = [
    tiposDeSimbolos.ATRIBUA,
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
     * Lê um nome composto por uma ou mais palavras: "número", "coordenada X",
     * "cursor da coluna", "caixa de texto".
     * @param pararEmConjuncao Em listas de campos, para a leitura no "e" que antecede o próximo campo.
     */
    private nomeComposto(pararEmConjuncao: boolean = false): Simbolo[] {
        const palavras: Simbolo[] = [];
        while (this.verificarTipoSimboloAtual(tiposDeSimbolos.IDENTIFICADOR)) {
            if (pararEmConjuncao && this.simboloAtualEConjuncaoSeparadora()) break;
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

    private declaracaoAtribua(): Atribua {
        const simboloInicial = this.avancarEDevolverAnterior();

        let valor: Construto;
        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.HEXADECIMAL, tiposDeSimbolos.NÚMERO, tiposDeSimbolos.TEXTO])) {
            valor = new Literal(this.avancarEDevolverAnterior());
        } else if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS)) {
            valor = this.literalLogico();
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

        let construtoArgumento: Construto;
        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.TEXTO, tiposDeSimbolos.NÚMERO])) {
            construtoArgumento = new Literal(this.avancarEDevolverAnterior());
        } else if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.ARTIGOS_DEFINIDOS, tiposDeSimbolos.PRONOMES_DEMONSTRATIVOS_2A_PESSOA])) {
            construtoArgumento = this.referencia(`Esperado ou um literal de texto, ou uma referência ao contexto, após "Escreva".`);
        } else {
            throw this.erro(this.simboloAtual(), `Esperado ou um literal de texto, ou uma referência ao contexto, após "Escreva".`);
        }

        this.consumirFimDeDeclaracao();

        return new Escreva(simboloEscreva.linha, [construtoArgumento]);
    }

    /**
     * Um valor em uma condição: literal, "sim"/"não" ou referência ao contexto.
     */
    private valorCondicao(): Construto {
        if (this.verificarTipoSimboloAtualEUmDe([tiposDeSimbolos.NÚMERO, tiposDeSimbolos.TEXTO, tiposDeSimbolos.HEXADECIMAL])) {
            return new Literal(this.avancarEDevolverAnterior());
        }

        if (this.verificarTipoSimboloAtual(tiposDeSimbolos.LÓGICOS)) {
            return this.literalLogico();
        }

        return this.referencia(`Esperado um valor ou uma referência ao contexto na condição.`, true);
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
            return this.restoReferencia(this.avancarEDevolverAnterior(), true);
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
