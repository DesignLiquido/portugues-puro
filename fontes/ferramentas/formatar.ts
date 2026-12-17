/**
 * Formata código-fonte em Português Puro.
 *
 * Uso:
 *
 *     yarn formatar <arquivo> [--escrever]
 *
 * Sem `--escrever`, o código formatado vai para a saída padrão. Com `--escrever`, substitui o arquivo.
 * Arquivos são lidos e escritos em Windows-1252, como no compilador original.
 *
 * Regras, vindas do formatador da extensão Elender:
 *
 * - Campos de estrutura ficam um por linha, recuados em 2 espaços, com os separadores
 *   ("," , "e", "ou") no fim da linha. Um bloco de campos é seguido de uma linha em branco.
 * - O corpo de uma rotina fica recuado em 2 espaços. "Se X," no fim da linha abre um bloco
 *   recuado, que segue enquanto as instruções terminam em ";" e fecha no ".". "Itere." recua
 *   as instruções seguintes até o "Reitere." do mesmo nível.
 * - A primeira letra de cada instrução fica maiúscula.
 * - Contas com 4 ou mais operandos, ou em linhas com mais de 80 colunas, ficam uma parte por linha:
 *   o verbo, os operandos com 4 espaços a mais e os operadores e o destino com 2 a mais.
 * - Argumentos de "Processe" em linhas com mais de 80 colunas, ou mais de 4 argumentos, ficam um
 *   por linha, e "Retornando" ganha linha própria.
 * - Tabulações e recuos irregulares são normalizados. Textos, observações, qualificadores e
 *   comentários são preservados. Formatar de novo não muda nada.
 *
 * As quebras de campos e argumentos só são feitas quando o avaliador sintático confirma a
 * quantidade de partes; senão, a declaração fica numa linha só.
 */
import * as fs from 'fs';

import { Lexador } from '../lexador/lexador';
import { AvaliadorSintatico } from '../avaliador-sintatico/avaliador-sintatico';
import { Axioma } from '../declaracoes/axioma';
import { Estrutura } from '../declaracoes/estrutura';
import { Global } from '../declaracoes/global';
import { Processe } from '../declaracoes/processe';
import { DefinicaoRotina } from '../declaracoes/rotina';
import { Binario } from '../construtos/binario';
import { Declaracao } from '../declaracoes/declaracao';

/** Um comentário de linha ("\ ...") e a posição do texto da sentença em que ele apareceu. */
interface Comentario {
    texto: string;
    posicao: number;
}

/** Uma sentença do código: uma declaração, um cabeçalho, uma instrução ou um comentário sozinho. */
interface Sentenca {
    /** O texto numa linha só, sem o terminador e sem os comentários de linha. */
    texto: string;
    /** O sinal que encerra a sentença, ou '' no fim do arquivo e em comentários sozinhos. */
    terminador: '.' | ';' | ':' | ',' | '';
    comentarios: Comentario[];
    /** Coluna da primeira palavra, depois de trocar tabulações por 2 espaços. */
    coluna: number;
    linhasEmBrancoAntes: number;
    /** Se a sentença é só um comentário numa linha própria. */
    soComentario: boolean;
}

/** Uma palavra fora de textos, observações e qualificadores, com a posição no texto. */
interface Palavra {
    texto: string;
    inicio: number;
    fim: number;
}

const RECUO = '  ';
const LARGURA_MAXIMA = 80;
const iniciosDeCabecalho = ['rotina', 'função', 'procedimento'];
const operadoresQuebrados = ['mais', 'menos', 'vezes', 'dividido', 'junto'];
const formasDePor = ['por', 'pelo', 'pela', 'pelos', 'pelas'];
const preposicoesDeDestino = ['para', 'à', 'ao', 'às', 'aos'];
const iniciosDeCampo = ['um', 'uma', 'uns', 'umas'];

/**
 * Formata um código-fonte em Português Puro.
 * @param codigo O código, com quebras de linha "\n" ou "\r\n".
 * @returns O código formatado, com as mesmas quebras de linha do original.
 */
export function formatar(codigo: string): string {
    const quebra = codigo.includes('\r\n') ? '\r\n' : '\n';
    const sentencas = separarSentencas(codigo.replace(/\r\n/g, '\n'));
    const linhas = disporSentencas(sentencas);
    const terminaEmQuebra = /\n\s*$/.test(codigo);
    return linhas.join(quebra) + (terminaEmQuebra ? quebra : '');
}

/**
 * Separa o código em sentenças. Quebras de linha dentro de uma sentença viram espaços, e
 * espaços seguidos viram um só, exceto dentro de textos, observações e qualificadores.
 * @param codigo O código, com quebras de linha "\n".
 * @returns As sentenças, na ordem do código.
 */
function separarSentencas(codigo: string): Sentenca[] {
    const sentencas: Sentenca[] = [];
    let atual = novaSentenca();
    let ultimaEncerradaNaLinha = -1;
    let linha = 0;
    let linhasEmBranco = 0;
    let inicioDaLinha = true;

    const encerrar = (terminador: Sentenca['terminador']) => {
        atual.texto = atual.texto.trimEnd();
        atual.terminador = terminador;
        sentencas.push(atual);
        ultimaEncerradaNaLinha = linha;
        atual = novaSentenca();
    };

    for (let i = 0; i < codigo.length; i++) {
        if (inicioDaLinha) {
            const fimDoRecuo = pularRecuo(codigo, i);
            const fimDaLinha = codigo.indexOf('\n', i) === -1 ? codigo.length : codigo.indexOf('\n', i);
            if (fimDoRecuo === fimDaLinha) {
                // Linha em branco.
                if (atual.texto === '') linhasEmBranco++;
                i = fimDaLinha;
                linha++;
                continue;
            }
            if (atual.texto === '') {
                atual.coluna = codigo.slice(i, fimDoRecuo).replace(/\t/g, RECUO).length;
                atual.linhasEmBrancoAntes = linhasEmBranco;
                linhasEmBranco = 0;
            }
            i = fimDoRecuo;
            inicioDaLinha = false;
            if (i >= codigo.length) break;
        }

        const c = codigo[i];
        if (c === '\n') {
            linha++;
            inicioDaLinha = true;
            if (atual.texto !== '' && !atual.texto.endsWith(' ')) atual.texto += ' ';
            continue;
        }

        if (c === '\\') {
            const fim = codigo.indexOf('\n', i) === -1 ? codigo.length : codigo.indexOf('\n', i);
            const texto = codigo.slice(i, fim).trimEnd();
            if (atual.texto.trim() === '') {
                if (ultimaEncerradaNaLinha === linha && sentencas.length > 0) {
                    // Comentário depois do fim da sentença, na mesma linha.
                    const anterior = sentencas[sentencas.length - 1];
                    anterior.comentarios.push({ texto, posicao: anterior.texto.length });
                } else {
                    atual.texto = '';
                    atual.comentarios.push({ texto, posicao: 0 });
                    atual.soComentario = true;
                    sentencas.push(atual);
                    atual = novaSentenca();
                }
            } else {
                atual.comentarios.push({ texto, posicao: atual.texto.trimEnd().length });
            }
            i = fim - 1;
            continue;
        }

        // Observação depois do fim da sentença, na mesma linha: "Retorne. [fim]".
        if (c === '[' && atual.texto.trim() === '' && ultimaEncerradaNaLinha === linha && sentencas.length > 0) {
            const fim = fimProtegido(codigo, i);
            const anterior = sentencas[sentencas.length - 1];
            anterior.comentarios.push({ texto: codigo.slice(i, fim), posicao: anterior.texto.length });
            linha += (codigo.slice(i, fim).match(/\n/g) ?? []).length;
            i = fim - 1;
            continue;
        }

        // Observação sozinha na linha, como "[OPERAÇÕES COM LETRAS]": fica como um comentário.
        if (c === '[' && atual.texto.trim() === '' && restoDaLinhaVazio(codigo, fimProtegido(codigo, i))) {
            const fim = fimProtegido(codigo, i);
            atual.texto = '';
            atual.comentarios.push({ texto: codigo.slice(i, fim), posicao: 0 });
            atual.soComentario = true;
            sentencas.push(atual);
            atual = novaSentenca();
            linha += (codigo.slice(i, fim).match(/\n/g) ?? []).length;
            i = fim - 1;
            continue;
        }

        if (c === '"' || c === '[' || c === '(') {
            const fim = fimProtegido(codigo, i);
            atual.texto += codigo.slice(i, fim);
            linha += (codigo.slice(i, fim).match(/\n/g) ?? []).length;
            i = fim - 1;
            continue;
        }

        if (c === ' ' || c === '\t') {
            if (atual.texto !== '' && !atual.texto.endsWith(' ')) atual.texto += ' ';
            continue;
        }

        if ((c === '.' || c === ';' || c === ':') && !/[\p{L}\p{N}]/u.test(codigo[i + 1] ?? '')) {
            encerrar(c);
            continue;
        }

        // "Se X," no fim da linha abre um bloco de instruções.
        if (c === ',' && /^se\s/i.test(atual.texto) && restoDaLinhaVazio(codigo, i + 1)) {
            encerrar(',');
            continue;
        }

        atual.texto += c;
    }

    if (atual.texto.trim() !== '') {
        atual.texto = atual.texto.trimEnd();
        sentencas.push(atual);
    }

    return sentencas;
}

/** Uma sentença vazia, ainda sem texto. */
function novaSentenca(): Sentenca {
    return { texto: '', terminador: '', comentarios: [], coluna: 0, linhasEmBrancoAntes: 0, soComentario: false };
}

/**
 * A posição logo após os espaços e tabulações a partir de uma posição.
 * @param codigo O código.
 * @param inicio A posição inicial.
 * @returns A posição do primeiro caractere que não é espaço nem tabulação.
 */
function pularRecuo(codigo: string, inicio: number): number {
    let i = inicio;
    while (i < codigo.length && (codigo[i] === ' ' || codigo[i] === '\t' || codigo[i] === '\r')) i++;
    return i;
}

/**
 * Verifica se o resto da linha está vazio ou é só um comentário.
 * @param codigo O código.
 * @param inicio A posição a partir da qual olhar.
 * @returns Verdadeiro se não houver mais nada de código na linha.
 */
function restoDaLinhaVazio(codigo: string, inicio: number): boolean {
    const i = pularRecuo(codigo, inicio);
    return i >= codigo.length || codigo[i] === '\n' || codigo[i] === '\\';
}

/**
 * A posição logo após um trecho protegido: um texto entre aspas (com aspas duplicadas dentro),
 * uma observação entre colchetes (que pode ocupar várias linhas) ou um qualificador entre parênteses.
 * Um trecho sem fechamento vai até o fim da linha.
 * @param codigo O código.
 * @param inicio A posição da abertura.
 * @returns A posição depois do fechamento.
 */
function fimProtegido(codigo: string, inicio: number): number {
    const abertura = codigo[inicio];
    const fimDaLinha = codigo.indexOf('\n', inicio) === -1 ? codigo.length : codigo.indexOf('\n', inicio);
    if (abertura === '"') {
        for (let i = inicio + 1; i < fimDaLinha; i++) {
            if (codigo[i] !== '"') continue;
            if (codigo[i + 1] === '"') { i++; continue; }
            return i + 1;
        }
        return fimDaLinha;
    }
    if (abertura === '[') {
        const fim = codigo.indexOf(']', inicio);
        return fim === -1 ? fimDaLinha : fim + 1;
    }
    let profundidade = 0;
    for (let i = inicio; i < fimDaLinha; i++) {
        if (codigo[i] === '(') profundidade++;
        if (codigo[i] === ')' && --profundidade === 0) return i + 1;
    }
    return fimDaLinha;
}

/**
 * As palavras de um texto de sentença, ignorando textos, observações e qualificadores.
 * @param texto O texto de uma sentença.
 * @returns As palavras, com as posições.
 */
function palavrasDe(texto: string): Palavra[] {
    const palavras: Palavra[] = [];
    let i = 0;
    while (i < texto.length) {
        const c = texto[i];
        if (c === '"' || c === '[' || c === '(') {
            i = fimProtegido(texto, i);
            continue;
        }
        if (c === ' ' || c === ',') {
            i++;
            continue;
        }
        const inicio = i;
        while (i < texto.length && !' ,"[('.includes(texto[i])) i++;
        palavras.push({ texto: texto.slice(inicio, i).toLowerCase(), inicio, fim: i });
    }
    return palavras;
}

/**
 * Dispõe as sentenças em linhas, com os recuos de cada bloco.
 * @param sentencas As sentenças do código.
 * @returns As linhas formatadas.
 */
function disporSentencas(sentencas: Sentenca[]): string[] {
    const linhas: string[] = [];
    let emRotina = false;
    let niveisDeLaco = 0;
    let niveisDeSe = 0;
    let depoisDeCampos = false;

    for (const sentenca of sentencas) {
        // Uma linha em branco encerra o corpo, a menos que a instrução seguinte continue recuada.
        if (sentenca.linhasEmBrancoAntes > 0 && emRotina && sentenca.coluna === 0) {
            emRotina = false;
        }

        let embranco = sentenca.linhasEmBrancoAntes;
        if (depoisDeCampos && embranco === 0 && !sentenca.soComentario) embranco = 1;
        if (linhas.length > 0) for (let i = 0; i < embranco; i++) linhas.push('');
        depoisDeCampos = false;

        if (sentenca.soComentario) {
            const recuo = emRotina ? RECUO.repeat(1 + niveisDeLaco + niveisDeSe) : '';
            linhas.push(recuo + sentenca.comentarios[0].texto);
            continue;
        }

        const primeira = palavrasDe(sentenca.texto)[0]?.texto ?? '';
        if (iniciosDeCabecalho.includes(primeira) && (sentenca.terminador === ':' || sentenca.terminador === ';')) {
            linhas.push(comComentarios(sentenca.texto + sentenca.terminador, sentenca.comentarios));
            emRotina = sentenca.terminador === ':' || emRotina;
            niveisDeLaco = 0;
            niveisDeSe = 0;
            continue;
        }

        // Sem linha em branco, uma declaração sem recuo também encerra o corpo: "Uma caixa é ...".
        if (emRotina && sentenca.coluna === 0 && eDeclaracaoDeAltoNivel(sentenca)) {
            emRotina = false;
        }

        if (!emRotina) {
            const campos = linhasDeCampos(sentenca);
            if (campos) {
                linhas.push(...campos);
                depoisDeCampos = true;
            } else {
                linhas.push(comComentarios(sentenca.texto + sentenca.terminador, sentenca.comentarios));
            }
            continue;
        }

        if (primeira === 'reitere' && niveisDeSe === 0 && niveisDeLaco > 0) niveisDeLaco--;
        const recuo = RECUO.repeat(1 + niveisDeLaco + niveisDeSe);
        linhas.push(...linhasDeInstrucao(sentenca, recuo));

        if (sentenca.terminador === ',') {
            niveisDeSe++;
        } else if (sentenca.terminador === '.') {
            niveisDeSe = 0;
            if (primeira === 'itere') niveisDeLaco++;
        }
    }

    return linhas;
}

/**
 * Junta os comentários de uma sentença ao fim de uma linha.
 * @param linha A linha.
 * @param comentarios Os comentários.
 * @returns A linha com os comentários, separados por espaço.
 */
function comComentarios(linha: string, comentarios: Comentario[]): string {
    return [linha, ...comentarios.map(c => c.texto)].join(' ');
}

/**
 * Analisa o texto de uma sentença de alto nível com o avaliador sintático.
 * @param texto O texto da sentença, com o terminador.
 * @returns A primeira declaração, ou undefined se a sentença não for válida sozinha.
 */
function analisarSozinha(texto: string): Declaracao | undefined {
    try {
        const avaliador = new AvaliadorSintatico();
        const { simbolos, erros } = new Lexador().mapear([texto]);
        if (erros.length > 0) return undefined;
        return avaliador.analisar(simbolos)[0];
    } catch {
        return undefined;
    }
}

/**
 * Verifica se uma sentença é uma definição de tipo ou de variável global.
 * @param sentenca A sentença.
 * @returns Verdadeiro para estruturas, axiomas e variáveis globais.
 */
function eDeclaracaoDeAltoNivel(sentenca: Sentenca): boolean {
    const declaracao = analisarSozinha(sentenca.texto + sentenca.terminador);
    return declaracao instanceof Estrutura || declaracao instanceof Global || declaracao instanceof Axioma;
}

/**
 * As linhas de uma estrutura ou variável global com campos, um campo por linha.
 * @param sentenca A sentença de alto nível.
 * @returns As linhas, ou undefined se a sentença não tiver campos ou a quebra não for confirmada.
 */
function linhasDeCampos(sentenca: Sentenca): string[] | undefined {
    if (sentenca.terminador !== '.') return undefined;
    const declaracao = analisarSozinha(sentenca.texto + '.');
    let quantidade: number | undefined;
    if (declaracao instanceof Estrutura) quantidade = declaracao.campos.length;
    if (declaracao instanceof Global && declaracao.tipoProprio) quantidade = declaracao.tipoProprio.campos.length;
    if (!quantidade) return undefined;

    const texto = sentenca.texto;
    const palavras = palavrasDe(texto);
    const verbo = palavras.findIndex(p => p.texto === 'é' || p.texto === 'são');
    const com = palavras.findIndex((p, i) => i > verbo && (p.texto === 'com' || p.texto === 'contendo'));
    if (verbo < 0 || com < 0) return undefined;

    const partes = separarPartes(texto, palavras.slice(com + 1), palavras[com].fim, texto.length);
    if (partes.length !== quantidade) return undefined;

    const comentarios = [...sentenca.comentarios];
    const tirarComentarios = (ate: number) => {
        const tirados: Comentario[] = [];
        while (comentarios.length > 0 && comentarios[0].posicao <= ate) tirados.push(comentarios.shift()!);
        return tirados;
    };

    const linhas = [comComentarios(texto.slice(0, palavras[com].fim), tirarComentarios(palavras[com].fim))];
    partes.forEach((parte, indice) => {
        const ultima = indice === partes.length - 1;
        const linha = RECUO + parte.texto + (ultima ? '.' : parte.separador);
        linhas.push(comComentarios(linha, ultima ? comentarios.splice(0) : tirarComentarios(parte.fimComSeparador)));
    });
    return linhas;
}

/** Uma parte de uma lista (campo ou argumento), com o separador que a segue. */
interface Parte {
    texto: string;
    separador: string;
    fimComSeparador: number;
}

/**
 * Separa uma lista de campos ou argumentos em "," e nas conjunções "e" e "ou" seguidas
 * do início de outra parte: um artigo, um número, um texto.
 * @param texto O texto da sentença.
 * @param palavras As palavras da lista.
 * @param inicio A posição em que a lista começa.
 * @param fim A posição em que a lista termina.
 * @param soComArtigo Se as conjunções só separam quando seguidas de "um", "uma", "uns" ou "umas".
 * @returns As partes.
 */
function separarPartes(texto: string, palavras: Palavra[], inicio: number, fim: number, soComArtigo = true): Parte[] {
    const partes: Parte[] = [];
    let inicioDaParte = inicio;
    const fechar = (fimDaParte: number, separador: string, fimComSeparador: number) => {
        partes.push({ texto: texto.slice(inicioDaParte, fimDaParte).trim(), separador, fimComSeparador });
        inicioDaParte = fimComSeparador;
    };

    for (let i = inicio; i < fim; i++) {
        const c = texto[i];
        if (c === '"' || c === '[' || c === '(') {
            i = fimProtegido(texto, i) - 1;
            continue;
        }
        if (c === ',') {
            const seguinte = palavras.find(p => p.inicio > i);
            if (seguinte && (seguinte.texto === 'e' || seguinte.texto === 'ou') && texto.slice(i + 1, seguinte.inicio).trim() === '') {
                fechar(i, `, ${texto.slice(seguinte.inicio, seguinte.fim)}`, seguinte.fim);
                i = seguinte.fim - 1;
            } else {
                fechar(i, ',', i + 1);
            }
            continue;
        }
    }
    partes.push({ texto: texto.slice(inicioDaParte, fim).trim(), separador: '', fimComSeparador: fim });

    // Dentro de cada parte separada por vírgulas, as conjunções também separam.
    return partes.flatMap(parte => separarConjuncoes(parte, soComArtigo)).filter(p => p.texto !== '');
}

/**
 * Separa uma parte nas conjunções "e" e "ou" seguidas do início de outra parte.
 * @param parte A parte.
 * @param soComArtigo Se só artigos indefinidos começam outra parte.
 * @returns As partes resultantes. A última mantém o separador da original.
 */
function separarConjuncoes(parte: Parte, soComArtigo: boolean): Parte[] {
    const palavras = palavrasDe(parte.texto);
    const resultado: Parte[] = [];
    let inicio = 0;
    for (let i = 1; i < palavras.length - 1; i++) {
        if (palavras[i].texto !== 'e' && palavras[i].texto !== 'ou') continue;
        const seguinte = palavras[i + 1];
        const comecaParte = iniciosDeCampo.includes(seguinte.texto) || /^\d/.test(seguinte.texto) ||
            (!soComArtigo && ['o', 'a', 'os', 'as'].includes(seguinte.texto));
        if (!comecaParte) continue;
        resultado.push({
            texto: parte.texto.slice(inicio, palavras[i].inicio).trim(),
            separador: ' ' + parte.texto.slice(palavras[i].inicio, palavras[i].fim),
            fimComSeparador: parte.fimComSeparador - parte.texto.length + palavras[i].fim,
        });
        inicio = palavras[i].fim;
    }
    resultado.push({ texto: parte.texto.slice(inicio).trim(), separador: parte.separador, fimComSeparador: parte.fimComSeparador });
    return resultado;
}

/**
 * As linhas de uma instrução do corpo de uma rotina, quebrando contas e argumentos longos.
 * @param sentenca A instrução.
 * @param recuo O recuo da instrução.
 * @returns As linhas.
 */
function linhasDeInstrucao(sentenca: Sentenca, recuo: string): string[] {
    const texto = maiuscula(sentenca.texto);
    const umaLinha = recuo + texto + sentenca.terminador;
    const quebradas = texto.includes('\n') ? undefined :
        (quebrarProcesse(texto, sentenca.terminador, recuo, umaLinha.length) ??
            quebrarConta(texto, sentenca.terminador, recuo, umaLinha.length));
    const linhas = quebradas ?? [umaLinha];
    linhas[linhas.length - 1] = comComentarios(linhas[linhas.length - 1], sentenca.comentarios);
    return linhas;
}

/**
 * O texto com a primeira letra maiúscula.
 * @param texto O texto.
 * @returns O texto, com a primeira letra em maiúscula.
 */
function maiuscula(texto: string): string {
    return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}

/**
 * Analisa uma instrução dentro de uma rotina vazia, para confirmar a quebra.
 * @param texto A instrução, sem o terminador.
 * @returns A instrução lida, ou undefined se não for válida sozinha.
 */
function analisarInstrucao(texto: string): Declaracao | undefined {
    try {
        const avaliador = new AvaliadorSintatico();
        const { simbolos, erros } = new Lexador().mapear(['Rotina para que se formate:', RECUO + texto + '.']);
        if (erros.length > 0) return undefined;
        const declaracoes = avaliador.analisarComRecuperacao(simbolos);
        const rotina = declaracoes.find(d => d instanceof DefinicaoRotina) as DefinicaoRotina | undefined;
        return avaliador.erros.length === 0 ? rotina?.corpo[0] : undefined;
    } catch {
        return undefined;
    }
}

/**
 * Quebra os argumentos de um "Processe": um por linha, e "Retornando" numa linha própria.
 * @param texto A instrução.
 * @param terminador O terminador.
 * @param recuo O recuo da instrução.
 * @param largura A largura da instrução numa linha só.
 * @returns As linhas, ou undefined se a instrução não precisar ou não puder ser quebrada.
 */
function quebrarProcesse(texto: string, terminador: string, recuo: string, largura: number): string[] | undefined {
    const palavras = palavrasDe(texto);
    if (palavras[0]?.texto !== 'processe') return undefined;
    const com = palavras.findIndex(p => p.texto === 'com');
    if (com < 0) return undefined;

    const processe = analisarInstrucao(texto);
    if (!(processe instanceof Processe)) return undefined;
    const quantidade = processe.argumentos.length;
    if (quantidade <= 4 && largura <= LARGURA_MAXIMA) return undefined;

    const retornando = palavras.findIndex((p, i) => i > com && p.texto === 'retornando');
    const fimDosArgumentos = retornando >= 0 ? palavras[retornando].inicio : texto.length;
    const partes = separarPartes(texto, palavras.slice(com + 1), palavras[com].fim, fimDosArgumentos, false);
    if (partes.length !== quantidade) return undefined;

    const continuacao = recuo + RECUO;
    const operando = continuacao + RECUO;
    const linhas = [recuo + texto.slice(0, palavras[com].fim)];
    partes.forEach((parte, indice) => {
        const ultima = indice === partes.length - 1;
        linhas.push(operando + parte.texto + (ultima ? (retornando >= 0 ? '' : terminador) : parte.separador));
    });
    if (retornando >= 0) {
        linhas.push(continuacao + 'Retornando');
        linhas.push(operando + texto.slice(palavras[retornando].fim).trim() + terminador);
    }
    return linhas;
}

/**
 * Quebra uma conta: o verbo, depois os operandos e os operadores alternados, e por fim o destino.
 * @param texto A instrução.
 * @param terminador O terminador.
 * @param recuo O recuo da instrução.
 * @param largura A largura da instrução numa linha só.
 * @returns As linhas, ou undefined se a instrução não precisar ou não puder ser quebrada.
 */
function quebrarConta(texto: string, terminador: string, recuo: string, largura: number): string[] | undefined {
    const palavras = palavrasDe(texto);
    if (palavras.length < 2 || palavras[0].texto === 'se' || palavras[0].texto === 'processe') return undefined;

    // Operadores: "mais", "menos", "vezes", "dividido por", "junto com".
    const operadores: { inicio: number; fim: number }[] = [];
    for (let i = 1; i < palavras.length - 1; i++) {
        const palavra = palavras[i].texto;
        if (!operadoresQuebrados.includes(palavra)) continue;
        if (palavra === 'dividido' && !formasDePor.includes(palavras[i + 1].texto)) continue;
        if (palavra === 'junto' && palavras[i + 1].texto !== 'com') continue;
        const fim = palavra === 'dividido' || palavra === 'junto' ? palavras[++i].fim : palavras[i].fim;
        operadores.push({ inicio: palavras[palavra === 'dividido' || palavra === 'junto' ? i - 1 : i].inicio, fim });
    }
    if (operadores.length === 0) return undefined;
    if (operadores.length + 1 < 4 && largura <= LARGURA_MAXIMA) return undefined;

    const instrucao = analisarInstrucao(texto);
    if (!instrucao || contarOperacoes(instrucao) !== operadores.length) return undefined;

    const ultimo = operadores[operadores.length - 1];
    const destino = [...palavras].reverse().find(p => p.inicio > ultimo.fim && preposicoesDeDestino.includes(p.texto));

    const continuacao = recuo + RECUO;
    const operando = continuacao + RECUO;
    const linhas = [recuo + texto.slice(0, palavras[0].fim)];
    let inicio = palavras[0].fim;
    for (const operador of operadores) {
        linhas.push(operando + texto.slice(inicio, operador.inicio).trim());
        linhas.push(continuacao + texto.slice(operador.inicio, operador.fim));
        inicio = operador.fim;
    }
    if (destino) {
        linhas.push(operando + texto.slice(inicio, destino.inicio).trim());
        linhas.push(continuacao + texto.slice(destino.inicio, destino.fim));
        linhas.push(operando + texto.slice(destino.fim).trim() + terminador);
    } else {
        linhas.push(operando + texto.slice(inicio).trim() + terminador);
    }
    return linhas.some(l => l.trim() === '') ? undefined : linhas;
}

/**
 * Conta as operações aritméticas de uma instrução lida, procurando em todos os seus valores.
 * @param valor A instrução ou um valor dela.
 * @param vistos Os objetos já visitados, contra ciclos.
 * @returns A quantidade de operações.
 */
function contarOperacoes(valor: any, vistos = new Set<any>()): number {
    if (!valor || typeof valor !== 'object' || vistos.has(valor)) return 0;
    vistos.add(valor);
    let total = valor instanceof Binario ? 1 : 0;
    for (const chave of Object.keys(valor)) {
        if (chave === 'cabecalho' || chave === 'rotina') continue;
        total += contarOperacoes(valor[chave], vistos);
    }
    return total;
}

/**
 * Formata um arquivo pela linha de comando.
 * @param argumentos O caminho do arquivo e, opcionalmente, `--escrever`.
 */
function principal(argumentos: string[]): void {
    const escrever = argumentos.includes('--escrever');
    const caminho = argumentos.find(a => !a.startsWith('--'));
    if (!caminho) {
        console.error('Uso: yarn formatar <arquivo> [--escrever]');
        process.exit(1);
    }

    const codigo = new TextDecoder('windows-1252').decode(fs.readFileSync(caminho));
    const formatado = formatar(codigo);
    if (!escrever) {
        process.stdout.write(formatado);
        return;
    }
    fs.writeFileSync(caminho, codificarWindows1252(formatado));
}

/**
 * Codifica um texto em Windows-1252. Caracteres fora da página de código viram "?".
 * @param texto O texto.
 * @returns Os bytes.
 */
function codificarWindows1252(texto: string): Buffer {
    const tabela = new Map<string, number>();
    const decodificador = new TextDecoder('windows-1252');
    for (let byte = 0; byte < 256; byte++) tabela.set(decodificador.decode(Uint8Array.of(byte)), byte);
    return Buffer.from(Array.from(texto, c => tabela.get(c) ?? 0x3f));
}

if (require.main === module) {
    principal(process.argv.slice(2));
}
