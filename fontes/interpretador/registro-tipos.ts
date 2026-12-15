import { CampoEstrutura } from "../declaracoes/estrutura";

export interface DefinicaoTipo {
    nome: string;
    /** Tipo de que este tipo deriva. Ex.: "contagem" deriva de "número". */
    base?: string;
    /** Campos, quando o tipo é uma estrutura. */
    campos?: CampoEstrutura[];
    /** Valor inicial dos tipos primitivos. */
    valorPadrao?: () => any;
}

/** Limite de aninhamento de estruturas, para detectar estruturas que contêm a si mesmas. */
const PROFUNDIDADE_MAXIMA = 32;

/**
 * Propriedade que guarda o nome do tipo de um valor de estrutura.
 * Por ser um símbolo, não aparece ao escrever a estrutura nem ao percorrer seus campos.
 * É usada para escolher entre rotinas com o mesmo cabeçalho e tipos diferentes.
 */
export const TIPO_ESTRUTURA = Symbol('tipo da estrutura');

/**
 * Palavras que distinguem conceitos do mesmo tipo e não fazem parte do nome do tipo:
 * "um segundo número" e "um outro número" são números.
 */
export const distintivos = new Set([
    'segundo', 'segunda', 'terceiro', 'terceira', 'quarto', 'quarta', 'quinto', 'quinta', 'outro', 'outra'
]);

/**
 * Guarda os tipos conhecidos pelo interpretador: os primitivos e os
 * definidos pelo programa por meio de axiomas e estruturas.
 */
export class RegistroTipos {
    private tipos: Map<string, DefinicaoTipo>;

    constructor() {
        this.tipos = new Map();

        this.definir({ nome: 'número', valorPadrao: () => 0 });
        this.definir({ nome: 'byte', valorPadrao: () => 0 });
        this.definir({ nome: 'string', valorPadrao: () => '' });
        this.definir({ nome: 'texto', valorPadrao: () => '' });
        this.definir({ nome: 'caractere', valorPadrao: () => '' });
        this.definir({ nome: 'sinalizador', valorPadrao: () => false });
        this.definir({ nome: 'estrutura', valorPadrao: () => ({}) });
    }

    definir(definicao: DefinicaoTipo): void {
        this.tipos.set(definicao.nome.toLowerCase(), definicao);
    }

    obter(nome: string): DefinicaoTipo | undefined {
        return this.tipos.get(nome.toLowerCase());
    }

    /**
     * Em português, o substantivo vem antes dos adjetivos e complementos:
     * "coordenada X" é uma coordenada, "endereço base" é um endereço,
     * "quantidade de caracteres" é uma quantidade.
     * Por isso o tipo de um nome é o seu maior prefixo que corresponde a um tipo conhecido.
     * Plurais simples também são reconhecidos: "bytes" -> "byte".
     */
    resolverPorPrefixo(nome: string): DefinicaoTipo | undefined {
        const palavras = nome.toLowerCase().split(/\s+/).filter(p => p.length > 0);
        while (palavras.length > 1 && distintivos.has(palavras[0])) palavras.shift();
        for (let tamanho = palavras.length; tamanho > 0; tamanho--) {
            const candidato = palavras.slice(0, tamanho).join(' ');
            const definicao = this.obter(candidato);
            if (definicao) return definicao;

            if (candidato.endsWith('s')) {
                const singular = this.obter(candidato.slice(0, -1));
                if (singular) return singular;
            }
        }

        return undefined;
    }

    /**
     * Valor inicial de um tipo: 0 para números, "" para textos,
     * e um objeto com os valores iniciais de cada campo para estruturas.
     * Tipos desconhecidos têm valor inicial indefinido.
     */
    valorPadrao(nomeTipo: string, profundidade: number = 0): any {
        if (profundidade > PROFUNDIDADE_MAXIMA) {
            throw new Error(`A estrutura "${nomeTipo}" contém a si mesma. Estruturas não podem ser recursivas.`);
        }

        const definicao = this.obter(nomeTipo);
        if (!definicao) return undefined;

        if (definicao.campos) {
            const valor: any = {};
            for (const campo of definicao.campos) {
                valor[campo.nome] = this.valorPadraoCampo(campo, profundidade + 1);
            }

            valor[TIPO_ESTRUTURA] = definicao.nome;
            return valor;
        }

        if (definicao.valorPadrao) return definicao.valorPadrao();
        if (definicao.base) {
            const valor = this.valorPadrao(definicao.base, profundidade + 1);
            // "Uma caixa grande é uma caixa.": o valor é uma caixa grande, não só uma caixa.
            if (valor !== null && typeof valor === 'object' && valor[TIPO_ESTRUTURA]) {
                valor[TIPO_ESTRUTURA] = definicao.nome;
            }
            return valor;
        }

        return undefined;
    }

    /**
     * O tipo de onde um tipo deriva, em última instância: um primitivo ou uma estrutura.
     * "Uma contagem é um número." -> a raiz de "contagem" é "número".
     */
    raiz(nomeTipo: string): DefinicaoTipo | undefined {
        let definicao = this.obter(nomeTipo);
        for (let i = 0; definicao && i < PROFUNDIDADE_MAXIMA; i++) {
            if (definicao.campos || definicao.valorPadrao || !definicao.base) return definicao;
            definicao = this.obter(definicao.base);
        }

        return undefined;
    }

    /**
     * Verifica se um tipo é igual a outro ou deriva dele.
     * "Uma caixa grande é uma caixa." -> "caixa grande" deriva de "caixa".
     */
    derivaDe(nomeTipo: string, ancestral: string): boolean {
        let definicao = this.obter(nomeTipo);
        for (let i = 0; definicao && i < PROFUNDIDADE_MAXIMA; i++) {
            if (definicao.nome.toLowerCase() === ancestral.toLowerCase()) return true;
            definicao = definicao.base ? this.obter(definicao.base) : undefined;
        }

        return false;
    }

    /**
     * Os nomes dos campos marcados com "(referência)" na estrutura de um valor,
     * identificada pelo nome do seu tipo.
     */
    camposReferencia(nomeTipo: string | undefined): Set<string> {
        const raiz = nomeTipo ? this.raiz(nomeTipo) : undefined;
        return new Set((raiz?.campos ?? []).filter(c => c.referencia).map(c => c.nome));
    }

    private valorPadraoCampo(campo: CampoEstrutura, profundidade: number): any {
        // Referências começam inexistentes. Por isso uma estrutura pode
        // referenciar a si mesma: "um próximo nó (referência)".
        if (campo.referencia) return undefined;

        const tipo = this.resolverPorPrefixo(campo.tipo ?? campo.nome);
        const valorUnitario = () => tipo ? this.valorPadrao(tipo.nome, profundidade) : undefined;

        if (campo.quantidade !== undefined && campo.quantidade !== 1) {
            return Array.from({ length: campo.quantidade }, valorUnitario);
        }

        return valorUnitario();
    }
}
