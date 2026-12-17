import tiposDeSimbolos from "../tipos-de-simbolos";
import { ErroLexador } from "./erro-lexador";
import { Simbolo } from "../simbolo";
import { palavrasReservadas } from "../palavras-reservadas";

/**
 * O Lexador é responsável por transformar o código em uma coleção de tokens de linguagem.
 * Cada token de linguagem é representado por um tipo, um lexema e informações da linha de código em que foi expresso.
 * Também é responsável por mapear as palavras reservadas da linguagem, que não podem ser usadas por outras
 * estruturas, tais como nomes de variáveis, funções, literais e assim por diante.
 */
export class Lexador {
    codigo: string[];
    simbolos: Simbolo[];
    erros: ErroLexador[];
    atual: number;
    linha: number;
    inicioSimbolo: number;

    constructor() {
        this.codigo = [];
        this.simbolos = [];
        this.erros = [];
        this.atual = 0;
        this.linha = 0;
        this.inicioSimbolo = 0;
    }

    private éDigitoBase10(caractere: string): boolean {
        return caractere >= '0' && caractere <= '9';
    }

    private éDigitoBase16(caractere: string): boolean {
        return caractere >= '0' && caractere <= 'F';
    }

    /**
     * Letras de qualquer alfabeto, como no original, que aceita todas as letras do Windows-1252:
     * "o Ñ maiúsculo", "o œ minúsculo", "o ƒ".
     */
    private éAlfabeto(caractere: string): boolean {
        return caractere !== undefined && (/^\p{L}$/u.test(caractere) || caractere === '_');
    }

    /**
     * Símbolos que fazem parte de palavras, como no original: "byte#", "leitura&gravação",
     * "o & comercial", "o 'A' maiúsculo". O apóstrofo permite escrever como nome uma letra
     * que também é uma palavra da linguagem, como o artigo "A".
     */
    private éSimboloDePalavra(caractere: string): boolean {
        return caractere !== undefined && "'#&@%~£".includes(caractere);
    }

    private éAlfabetoOuDigito(caractere: any): boolean {
        return this.éDigitoBase10(caractere) || this.éAlfabeto(caractere);
    }

    private éFinalDaLinha(): boolean {
        if (this.codigo.length === this.linha) {
            return true;
        }
        return this.atual >= this.codigo[this.linha].length;
    }

    /**
     * Indica se o código está na última linha.
     * @returns Verdadeiro se contador de linhas está na última linha.
     *          Falso caso contrário.
     */
    private éUltimaLinha(): boolean {
        return this.linha >= this.codigo.length - 1;
    }

    private éFinalDoCodigo(): boolean {
        return this.éUltimaLinha() && this.codigo[this.codigo.length - 1].length <= this.atual;
    }

    private avançar(): void {
        this.atual += 1;
        if (this.éFinalDaLinha() && !this.éUltimaLinha()) {
            this.linha++;
            this.atual = 0;
        }
    }

    private adicionarSímbolo(tipo: string, literal: any = null): void {
        const texto: string = this.codigo[this.linha].substring(this.inicioSimbolo, this.atual);
        // O lexema é sempre texto. Para textos literais, é o conteúdo sem as aspas.
        const lexema = typeof literal === 'string' ? literal : texto;
        this.simbolos.push(new Simbolo(tipo, lexema, literal, this.linha + 1, this.inicioSimbolo));
    }

    /**
     * Avança dentro da linha atual, sem passar para a próxima.
     * Usado durante a leitura de números e palavras, para que o lexema
     * possa ser extraído da linha correta.
     */
    private avançarNaLinha(): void {
        this.atual += 1;
    }

    /**
     * Se a leitura chegou ao final da linha, passa para a próxima.
     */
    private passarParaProximaLinhaSeNecessario(): void {
        if (this.éFinalDaLinha() && !this.éUltimaLinha()) {
            this.linha++;
            this.atual = 0;
        }
    }

    private adicionarSímboloDeUmCaractere(tipo: string): void {
        this.avançarNaLinha();
        this.adicionarSímbolo(tipo);
        this.passarParaProximaLinhaSeNecessario();
    }

    private analisarHexadecimal(): void {
        this.avançarNaLinha();
        while (this.éDigitoBase16(this.codigo[this.linha][this.atual])) {
            this.avançarNaLinha();
        }

        // TODO: Vai ter parte decimal?
        /* if (this.codigo[this.linha][this.atual] == '.' && this.éDigitoBase16(this.codigo[this.linha][this.atual + 1])) {
            this.avançar();

            while (this.éDigitoBase10(this.codigo[this.linha][this.atual])) {
                this.avançar();
            }
        } */

        const hexadecimalCompleto = this.codigo[this.linha].substring(this.inicioSimbolo + 1, this.atual);

        this.adicionarSímbolo(tiposDeSimbolos.HEXADECIMAL, parseInt(hexadecimalCompleto, 16));
        this.passarParaProximaLinhaSeNecessario();
    }

    private analisarNúmeroBase10(): void {
        while (this.éDigitoBase10(this.codigo[this.linha][this.atual])) {
            this.avançarNaLinha();
        }

        if (this.codigo[this.linha][this.atual] == '.' && this.éDigitoBase10(this.codigo[this.linha][this.atual + 1])) {
            this.avançarNaLinha();

            while (this.éDigitoBase10(this.codigo[this.linha][this.atual])) {
                this.avançarNaLinha();
            }
        }

        const numeroCompleto = this.codigo[this.linha].substring(this.inicioSimbolo, this.atual);

        // Numeral misto, como no original: "3+1/2 quadrados" é três e meio.
        const misto = /^\+(\d+)\/(\d+)/.exec(this.codigo[this.linha].substring(this.atual));
        if (misto && !numeroCompleto.includes('.') && Number(misto[2]) !== 0) {
            this.atual += misto[0].length;
            this.adicionarSímbolo(tiposDeSimbolos.NÚMERO, parseFloat(numeroCompleto) + Number(misto[1]) / Number(misto[2]));
            this.passarParaProximaLinhaSeNecessario();
            return;
        }

        this.adicionarSímbolo(tiposDeSimbolos.NÚMERO, parseFloat(numeroCompleto));
        this.passarParaProximaLinhaSeNecessario();
    }

    private analisarTexto(delimitador = '"'): void {
        while (!this.éFinalDoCodigo()) {
            if (this.codigo[this.linha][this.atual] === delimitador) {
                // Aspas duplicadas dentro do texto são uma aspa do próprio texto: "diga ""olá""".
                if (delimitador !== '"' || this.codigo[this.linha][this.atual + 1] !== delimitador) break;
                this.avançar();
            }
            this.avançar();
        }

        if (this.éFinalDoCodigo()) {
            this.erros.push({
                linha: this.linha + 1,
                caractere: this.codigo[this.linha][this.atual - 1],
                mensagem: 'Texto não finalizado.',
            } as ErroLexador);
            return;
        }

        let valor = this.codigo[this.linha].substring(this.inicioSimbolo + 1, this.atual);
        if (delimitador === '"') valor = valor.split('""').join('"');
        this.adicionarSímbolo(tiposDeSimbolos.TEXTO, valor);
    }

    /**
     * Lê uma palavra: letras, dígitos e os símbolos de `éSimboloDePalavra`.
     * Hífens, barras e "+" entre letras também fazem parte dela, como no original:
     * "código-fonte", "palavra-passe", "entrada/saída", "twips/pixel".
     * Com espaços ou números ao redor, continuam sendo sinais: "- 1", "o número / 2", "1/2", "3+1/2".
     * Uma letra seguida de barra e espaço é uma abreviação: "s/" (sem), "c/" (com).
     */
    private identificarPalavraChave(): void {
        while (true) {
            const caractere = this.codigo[this.linha][this.atual];
            if (this.éAlfabetoOuDigito(caractere) || this.éSimboloDePalavra(caractere)) {
                this.avançarNaLinha();
                continue;
            }
            const seguinte = this.codigo[this.linha][this.atual + 1];
            if ((caractere === '-' || caractere === '/' || caractere === '+') && this.éAlfabeto(seguinte)) {
                this.avançarNaLinha();
                continue;
            }
            // "gdi+": um "+" no fim da palavra também faz parte dela.
            if (caractere === '+' && !this.éAlfabetoOuDigito(seguinte) && !this.éSimboloDePalavra(seguinte)) {
                this.avançarNaLinha();
                continue;
            }

            // "s/", "c/": abreviações de uma letra, como "designador s/ barra invertida" (sem).
            if (caractere === '/' && this.atual - this.inicioSimbolo === 1 && this.éAlfabeto(this.codigo[this.linha][this.inicioSimbolo]) &&
                (seguinte === undefined || seguinte === ' ' || seguinte === '\t')) {
                this.avançarNaLinha();
                continue;
            }
            break;
        }

        const codigo: string = this.codigo[this.linha].substring(this.inicioSimbolo, this.atual).toUpperCase();
        const tipo: string = codigo in palavrasReservadas ? (palavrasReservadas as { [palavra: string]: string })[codigo] : tiposDeSimbolos.IDENTIFICADOR;

        this.adicionarSímbolo(tipo);
        this.passarParaProximaLinhaSeNecessario();
    }

    /**
     * Comentários começam com `\` e vão até o final da linha.
     * Ex.: `Uma contagem é um número. \ isto é ignorado`
     */
    private ignorarComentario(): void {
        if (this.éUltimaLinha()) {
            this.atual = this.codigo[this.linha].length;
            return;
        }

        this.linha++;
        this.atual = 0;
    }

    /**
     * Observações ficam entre colchetes e podem ocupar mais de uma linha.
     * Ex.: `Um grau é um número [cujos valores vão de 0 até 3599].`
     */
    private ignorarObservacao(): void {
        const linhaInicial = this.linha + 1;
        this.avançar();
        while (!this.éFinalDoCodigo() && this.codigo[this.linha][this.atual] !== ']') {
            this.avançar();
        }

        if (this.éFinalDoCodigo()) {
            this.erros.push({
                linha: linhaInicial,
                caractere: '[',
                mensagem: 'Observação não finalizada: esperado "]".',
            } as ErroLexador);
            return;
        }

        this.avançar(); // Consome o ']'.
    }

    /**
     * Qualificadores ficam entre parênteses e fazem parte do cabeçalho de uma rotina,
     * como em "Rotina para que se centralize uma caixa dentro de uma segunda caixa (horizontalmente):".
     * Podem conter parênteses aninhados e terminam na mesma linha.
     * O literal é o texto interno normalizado, usado para comparar cabeçalhos e chamadas.
     */
    private analisarQualificador(): void {
        const linha = this.codigo[this.linha];
        let profundidade = 0;
        let fim = this.atual;
        for (; fim < linha.length; fim++) {
            if (linha[fim] === '(') profundidade++;
            if (linha[fim] === ')') profundidade--;
            if (profundidade === 0) break;
        }

        if (profundidade !== 0) {
            this.erros.push({
                linha: this.linha + 1,
                caractere: '(',
                mensagem: 'Qualificador não finalizado: esperado ")" na mesma linha.',
            } as ErroLexador);
            this.atual = linha.length;
            this.passarParaProximaLinhaSeNecessario();
            return;
        }

        const texto = linha.substring(this.atual, fim + 1);
        const normalizado = texto.slice(1, -1).trim().replace(/\s+/g, ' ').toLowerCase();
        this.simbolos.push(new Simbolo(tiposDeSimbolos.QUALIFICADOR, texto, normalizado, this.linha + 1, this.inicioSimbolo));
        this.atual = fim + 1;
        this.passarParaProximaLinhaSeNecessario();
    }

    private analisarCaractereAtual(): void {
        const caractere = this.codigo[this.linha][this.atual];

        switch (caractere) {
            case undefined: // Linha vazia.
                this.avançar();
                break;
            case '\\':
                this.ignorarComentario();
                break;
            case '[':
                this.ignorarObservacao();
                break;
            case '(':
                this.analisarQualificador();
                break;
            case ')':
                this.erros.push({
                    linha: this.linha + 1,
                    caractere: ')',
                    mensagem: 'Parêntese ")" sem o "(" correspondente.',
                } as ErroLexador);
                this.avançar();
                break;
            case '.':
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.PONTO);
                break;
            case ',':
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.VÍRGULA);
                break;
            case ':':
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.DOIS_PONTOS);
                break;
            case ';':
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.PONTO_E_VÍRGULA);
                break;
            case '-': // Sinal negativo: "-1", "- o número".
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.SUBTRAÇÃO);
                break;
            case '/':
                this.adicionarSímboloDeUmCaractere(tiposDeSimbolos.BARRA);
                break;
            case '$':
                this.analisarHexadecimal();
                break;
            case '"':
                this.avançar();
                this.analisarTexto('"');
                this.avançar();
                break;
            // Esta sessão ignora espaços em branco.
            case ' ':
            case '\0':
            case '\r':
            case '\t':
            case '\n':
                this.avançar();
                break;
            default:
                if (this.éDigitoBase10(caractere)) this.analisarNúmeroBase10(); // se o caractere for um dígito, analisa o número.
                // TODO: Adicionar suporte a números negativos, frações e números mistos.
                else if (this.éAlfabeto(caractere) || this.éSimboloDePalavra(caractere)) this.identificarPalavraChave();
                else {
                    this.erros.push({ // Se o caractere não for reconhecido, lança uma exceção.
                        linha: this.linha + 1,
                        caractere: caractere,
                        mensagem: 'Caractere inesperado.',
                    } as ErroLexador);
                    this.avançar();
                }
        }
    }

    /**
     * Como no compilador original, "chamado" designa como "denominado": "uma string chamada nome".
     * Só vale entre duas palavras e depois de um tipo, para que "uma chamada para" e
     * "a pilha de chamadas" continuem sendo nomes.
     */
    private marcarDesignadoresChamado(): void {
        const preposicoes = new Set(['de', 'da', 'do', 'das', 'dos', 'em', 'na', 'no', 'nas', 'nos', 'para', 'por']);
        for (let i = 1; i < this.simbolos.length - 1; i++) {
            const simbolo = this.simbolos[i];
            if (simbolo.tipo !== tiposDeSimbolos.IDENTIFICADOR || !/^chamad[oa]s?$/i.test(simbolo.lexema)) continue;
            const anterior = this.simbolos[i - 1];
            const seguinte = this.simbolos[i + 1];
            if (anterior.linha !== simbolo.linha || seguinte.linha !== simbolo.linha) continue;
            if (anterior.tipo !== tiposDeSimbolos.IDENTIFICADOR || preposicoes.has(anterior.lexema.toLowerCase())) continue;
            if (seguinte.tipo !== tiposDeSimbolos.IDENTIFICADOR) continue;
            simbolo.tipo = tiposDeSimbolos.INFORMAÇÕES_COMPLEMENTARES;
        }
    }

    mapear(codigo: string[]) {
        this.codigo = codigo;
        this.erros = [];
        this.simbolos = [];
        this.inicioSimbolo = 0;
        this.atual = 0;
        this.linha = 0;

        while (!this.éFinalDoCodigo()) {
            this.inicioSimbolo = this.atual;
            this.analisarCaractereAtual();
        }
        this.marcarDesignadoresChamado();

        return {
            simbolos: this.simbolos,
            erros: this.erros
        }
    }
}