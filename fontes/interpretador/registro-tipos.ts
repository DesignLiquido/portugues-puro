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
            const valor: { [campo: string]: any } = {};
            for (const campo of definicao.campos) {
                valor[campo.nome] = this.valorPadraoCampo(campo, profundidade + 1);
            }

            return valor;
        }

        if (definicao.valorPadrao) return definicao.valorPadrao();
        if (definicao.base) return this.valorPadrao(definicao.base, profundidade + 1);
        return undefined;
    }

    private valorPadraoCampo(campo: CampoEstrutura, profundidade: number): any {
        const tipo = this.resolverPorPrefixo(campo.tipo ?? campo.nome);
        const valorUnitario = () => tipo ? this.valorPadrao(tipo.nome, profundidade) : undefined;

        if (campo.quantidade !== undefined && campo.quantidade !== 1) {
            return Array.from({ length: campo.quantidade }, valorUnitario);
        }

        return valorUnitario();
    }
}
