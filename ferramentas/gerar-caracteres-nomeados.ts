/**
 * Gera `fontes/interpretador/caracteres-nomeados.ts` a partir da biblioteca padrão do
 * Português Puro original, que declara os caracteres com nome assim:
 *
 *     A quebra de linha [LF] é um byte igual a 10. \Line Feed
 *     As aspas duplas são um byte igual a 34.
 *
 * Uso:
 *
 *     yarn gerar-caracteres-nomeados "<caminho>/PAL-1000/Biblioteca padrão.pop"
 *
 * A biblioteca original é lida em Windows-1252, a sua codificação, e os códigos de 128 a 255
 * são convertidos para os caracteres correspondentes dessa página de código.
 * Ficam de fora:
 * - declarações comentadas (linhas iniciadas por "\");
 * - nomes que o lexador não lê como palavras, como "símbolo de /milhar" (barra no início da palavra);
 * - códigos sem caractere em Windows-1252 (129, 141, 143, 144 e 157);
 * - um nome repetido com outro código (vale a primeira declaração).
 */
import * as fs from 'fs';
import * as path from 'path';

const destino = path.join(__dirname, '..', 'fontes', 'interpretador', 'caracteres-nomeados.ts');

const declaracao = /^(O|A|Os|As)\s+(.+?)\s*(\[[^\]]*\])?\s+(é|são)\s+um byte igual a\s+(\d+)\s*\./i;
/** Palavras como o lexador as lê: letras, dígitos e os símbolos "'", "#", "&", "@", "%", "~", "£" e "_". */
const nomeValido = /^[\p{L}0-9'#&@%~£_]+(?:[ -][\p{L}0-9'#&@%~£_]+)*$/u;
const codigosSemCaractere = new Set([129, 141, 143, 144, 157]);

/** Extrai os caracteres com nome do texto da biblioteca, na ordem em que aparecem. */
export function extrairCaracteresNomeados(biblioteca: string): { tabela: Map<string, string>, ignorados: string[] } {
    const tabela = new Map<string, string>();
    const ignorados: string[] = [];
    const decodificador = new TextDecoder('windows-1252');

    for (const linha of biblioteca.split(/\r?\n/)) {
        const encontrado = declaracao.exec(linha);
        if (!encontrado) continue;

        const nome = encontrado[2].trim().toLowerCase().replace(/\s+/g, ' ');
        const codigo = Number(encontrado[5]);
        if (!nomeValido.test(nome) || /^[0-9]/.test(nome)) {
            ignorados.push(nome);
            continue;
        }
        if (codigo > 255 || codigosSemCaractere.has(codigo)) {
            ignorados.push(`${nome} (código ${codigo} sem caractere)`);
            continue;
        }

        const caractere = decodificador.decode(Uint8Array.of(codigo));
        const anterior = tabela.get(nome);
        if (anterior !== undefined) {
            if (anterior !== caractere) ignorados.push(`${nome} (repetido com outro código)`);
            continue;
        }
        tabela.set(nome, caractere);
    }

    return { tabela, ignorados };
}

/** Escreve um caractere como literal TypeScript, escapando os invisíveis e os que precisam de escape. */
function literal(caractere: string): string {
    const codigo = caractere.charCodeAt(0);
    if (codigo < 0x20 || (codigo >= 0x7f && codigo <= 0xa0) || codigo === 0xad || caractere === "'" || caractere === '\\') {
        return `'\\u${codigo.toString(16).padStart(4, '0')}'`;
    }
    return `'${caractere}'`;
}

export function gerarCodigo(tabela: Map<string, string>): string {
    // Nomes com apóstrofo, como "'a' maiúsculo", têm o apóstrofo escapado.
    const linhas = [...tabela].map(([nome, caractere]) => `    '${nome.replace(/'/g, "\\'")}': ${literal(caractere)},`);
    return `/**
 * Os caracteres que têm nome na biblioteca original, como "a quebra de linha" e "a barra invertida".
 *
 * Gerado por ferramentas/gerar-caracteres-nomeados.ts a partir das declarações
 * "<nome> é um byte igual a <código>." da biblioteca padrão do Português Puro original.
 * Não altere à mão: rode o gerador de novo. Os códigos de 128 a 255 seguem a página de código
 * Windows-1252, que é a codificação da biblioteca original. Ficaram de fora os poucos nomes
 * que o lexador não lê como palavras, como "símbolo de /milhar".
 */
export const caracteresNomeados: { [nome: string]: string } = {
${linhas.join('\n')}
};
`;
}

if (require.main === module) {
    const origem = process.argv[2];
    if (!origem) {
        console.error('Uso: yarn gerar-caracteres-nomeados "<caminho>/PAL-1000/Biblioteca padrão.pop"');
        process.exit(1);
    }

    const biblioteca = new TextDecoder('windows-1252').decode(fs.readFileSync(origem));
    const { tabela, ignorados } = extrairCaracteresNomeados(biblioteca);
    fs.writeFileSync(destino, gerarCodigo(tabela), 'utf-8');
    console.log(`${tabela.size} caracteres com nome escritos em ${path.relative(process.cwd(), destino)}.`);
    console.log(`${ignorados.length} declarações ignoradas: ${ignorados.join('; ')}`);
}
