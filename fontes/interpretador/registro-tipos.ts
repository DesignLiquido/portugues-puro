import { CampoEstrutura } from "../declaracoes/estrutura";

export interface DefinicaoTipo {
    nome: string;
    /** Tipo de que este tipo deriva. Ex.: "contagem" deriva de "número". */
    base?: string;
    /** Campos, quando o tipo é uma estrutura. */
    campos?: CampoEstrutura[];
    /** Valor inicial dos tipos primitivos. */
    valorPadrao?: () => any;
    /**
     * Em listas encadeadas ("uns vértices"), o nome do tipo dos itens ("vértice").
     */
    itemDe?: string;
    /** Se o tipo é feminino, pelo artigo com que o programa o definiu: "Uma caixa é ...". */
    feminino?: boolean;
    /** Em unidades de medida, quantas unidades do tipo base valem uma deste tipo: "Um pé são 12 polegadas." */
    escala?: number;
    /** Em ponteiros, o tipo apontado: "Um endereço de byte é um ponteiro para um byte." */
    apontaPara?: string;
}

/**
 * Propriedade que guarda, em um item de lista, a lista encadeada a que ele pertence.
 * Impede que um item seja acrescentado a duas listas, o que corromperia ambas.
 */
export const LISTA_DONA = Symbol('lista dona');

/**
 * Marca um item destruído com "Destrua", guardando a linha da destruição.
 * Outros nomes podem continuar apontando para ele, como ponteiros soltos no
 * compilador original; usar o item por meio deles é um erro.
 */
export const DESTRUIDO = Symbol('destruído');

/** Preposições que encerram a parte de um nome que vai para o plural: "caixas de texto". */
const preposicoesDoNome = new Set(['de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'com', 'para', 'sem', 'sob', 'sobre']);

function pluraisDaPalavra(palavra: string): string[] {
    if (palavra.endsWith('ão')) return [palavra.slice(0, -2) + 'ões', palavra.slice(0, -2) + 'ães', palavra + 's'];
    if (palavra.endsWith('m')) return [palavra.slice(0, -1) + 'ns'];
    if (/[rz]$/.test(palavra)) return [palavra + 'es'];
    if (palavra.endsWith('il')) return [palavra.slice(0, -2) + 'is', palavra.slice(0, -1) + 'eis'];
    if (palavra.endsWith('el')) return [palavra.slice(0, -2) + 'éis', palavra.slice(0, -1) + 'is'];
    if (palavra.endsWith('ol')) return [palavra.slice(0, -2) + 'óis'];
    if (/[au]l$/.test(palavra)) return [palavra.slice(0, -1) + 'is'];
    if (palavra.endsWith('s') || palavra.endsWith('x')) return [palavra];
    return [palavra + 's'];
}

/**
 * Formas plurais prováveis de um nome de tipo. Em nomes compostos, vão para o plural
 * a primeira palavra ("caixas de texto") ou todas as palavras antes da primeira
 * preposição ("linhas retas").
 */
export function pluraisDoTipo(nome: string): string[] {
    const palavras = nome.toLowerCase().split(/\s+/).filter(p => p.length > 0);
    const resultado = new Set<string>();
    if (palavras.length === 0) return [];

    let fimDoNucleo = palavras.findIndex(p => preposicoesDoNome.has(p));
    if (fimDoNucleo === -1) fimDoNucleo = palavras.length;

    for (const primeira of pluraisDaPalavra(palavras[0])) {
        resultado.add([primeira, ...palavras.slice(1)].join(' '));

        const nucleo = palavras.slice(1, fimDoNucleo).map(p => pluraisDaPalavra(p)[0]);
        resultado.add([primeira, ...nucleo, ...palavras.slice(fimDoNucleo)].join(' '));
    }

    return [...resultado];
}

/**
 * Formas alternativas do nome de um campo de lista: o compilador original aceita
 * "próxima página" por "próximo página", "primeira linha" por "primeiro linha"
 * e "precedente vértice" por "vértice anterior".
 */
export function alternativasDoCampo(campo: string): string[] {
    const trocas: [RegExp, string][] = [
        [/^próxima /, 'próximo '], [/^primeira /, 'primeiro '], [/^última /, 'último '],
        [/^precedente (.+)$/, '$1 anterior'],
    ];
    return trocas.filter(([padrao]) => padrao.test(campo)).map(([padrao, troca]) => campo.replace(padrao, troca));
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
 * "um segundo número", "um outro número" e "um novo número" são números.
 */
export const distintivos = new Set(
    ['segundo', 'segunda', 'terceiro', 'terceira', 'quarto', 'quarta', 'quinto', 'quinta', 'outro', 'outra', 'novo', 'nova']
        .flatMap(palavra => [palavra, palavra + 's']) // "umas outras abas"
);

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
        // Bases das listas duplamente encadeadas: "Um vértice é uma lista com ..."
        // define os itens; "uns vértices" é a lista que os encadeia.
        this.definir({ nome: 'lista', campos: [] });
        this.definir({ nome: 'listas', campos: [] });
    }

    /**
     * Define um tipo de item de lista ("Um vértice é uma lista com uma localização.")
     * e a lista encadeada desses itens.
     *
     * Cada item ganha os campos "próximo <tipo>" e "<tipo> anterior", e a lista,
     * "primeiro <tipo>" e "último <tipo>". Todos são referências, que começam inexistentes.
     * A lista é registrada com as formas plurais do nome: "uns vértices", "umas caixas de texto".
     */
    definirItemDeLista(nome: string, campos: CampoEstrutura[], feminino?: boolean): void {
        nome = nome.toLowerCase();
        this.definir({
            nome,
            feminino,
            base: 'lista',
            campos: [
                ...campos,
                { nome: `próximo ${nome}`, tipo: nome, referencia: true },
                { nome: `${nome} anterior`, tipo: nome, referencia: true },
            ],
        });

        for (const plural of pluraisDoTipo(nome)) {
            if (plural === nome || this.obter(plural)) continue;
            this.definir({
                nome: plural,
                base: 'listas',
                itemDe: nome,
                campos: [
                    { nome: `primeiro ${nome}`, tipo: nome, referencia: true },
                    { nome: `último ${nome}`, tipo: nome, referencia: true },
                ],
            });
        }
    }

    /** O tipo dos itens de uma lista encadeada, ou `undefined` se o tipo não for uma lista encadeada. */
    itemDaLista(nomeTipo: string | undefined): string | undefined {
        if (!nomeTipo || !this.derivaDe(nomeTipo, 'listas')) return undefined;
        let definicao = this.obter(nomeTipo);
        for (let i = 0; definicao && i < PROFUNDIDADE_MAXIMA; i++) {
            if (definicao.itemDe) return definicao.itemDe;
            definicao = definicao.base ? this.obter(definicao.base) : undefined;
        }

        return undefined;
    }

    /**
     * Itens e listas encadeadas são acessados por referência, como os ponteiros do
     * compilador original: atribuí-los não os copia, e eles são iguais apenas a si mesmos.
     */
    ePorReferencia(nomeTipo: string | undefined): boolean {
        return !!nomeTipo && (this.derivaDe(nomeTipo, 'lista') || this.derivaDe(nomeTipo, 'listas'));
    }

    /**
     * Os campos de encadeamento de um item ("próximo vértice", "vértice anterior"),
     * que não aparecem ao escrever o item.
     */
    camposDeEncadeamento(nomeTipo: string | undefined): Set<string> {
        const item = this.tipoDeItemOriginal(nomeTipo);
        return item ? new Set([`próximo ${item}`, `${item} anterior`]) : new Set();
    }

    /**
     * O tipo de item definido com "é uma lista" de que um tipo deriva: "tarefa" para "tarefa urgente"
     * em "Uma tarefa urgente é uma tarefa com uma data.". Os campos de encadeamento levam o nome dele,
     * para que itens derivados possam estar nas listas do tipo original.
     */
    tipoDeItemOriginal(nomeTipo: string | undefined): string | undefined {
        let definicao = nomeTipo ? this.obter(nomeTipo) : undefined;
        for (let i = 0; definicao && i < PROFUNDIDADE_MAXIMA; i++) {
            if (definicao.base === 'lista' && definicao.nome !== 'lista') return definicao.nome;
            definicao = definicao.base ? this.obter(definicao.base) : undefined;
        }
        return undefined;
    }

    /** A definição de um campo na estrutura de um tipo. */
    campo(nomeTipo: string | undefined, nomeCampo: string): CampoEstrutura | undefined {
        const raiz = nomeTipo ? this.raiz(nomeTipo) : undefined;
        return raiz?.campos?.find(c => c.nome === nomeCampo);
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
     * Encontra um tipo pelo nome no singular ou em uma das suas formas plurais,
     * inclusive as compostas: "unidades numéricas" é "unidade numérica".
     */
    resolverForma(nome: string): DefinicaoTipo | undefined {
        const minusculo = nome.toLowerCase();
        const direto = this.obter(minusculo);
        if (direto) return direto;
        for (const definicao of this.tipos.values()) {
            if (pluraisDoTipo(definicao.nome).includes(minusculo)) return definicao;
        }
        return minusculo.endsWith('s') ? this.obter(minusculo.slice(0, -1)) : undefined;
    }

    /**
     * Quantas unidades de base vale uma unidade de medida, multiplicando as escalas ao longo
     * dos tipos base: com "Um pé são 12 polegadas." e "Uma polegada são 1440 twips.", um pé vale 17280.
     * Devolve `undefined` se o tipo não existe ou não é numérico.
     */
    escalaDe(nome: string): number | undefined {
        let fator = 1;
        let definicao = this.resolverForma(nome);
        for (let i = 0; definicao && i < PROFUNDIDADE_MAXIMA; i++) {
            if (definicao.escala !== undefined) fator *= definicao.escala;
            if (definicao.valorPadrao) return typeof definicao.valorPadrao() === 'number' ? fator : undefined;
            if (definicao.campos || !definicao.base) return undefined;
            definicao = this.resolverForma(definicao.base);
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
                // Campos sobrepostos não têm valor próprio: são outro nome para o campo de baixo.
                if (campo.sob) continue;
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
    /** Quantos passos de tipo base levam de um tipo a um ancestral seu: 0 se for o próprio tipo. */
    passosAte(nomeTipo: string, ancestral: string): number {
        let definicao = this.obter(nomeTipo);
        for (let passos = 0; definicao && passos < PROFUNDIDADE_MAXIMA; passos++) {
            if (definicao.nome.toLowerCase() === ancestral.toLowerCase()) return passos;
            definicao = definicao.base ? this.obter(definicao.base) : undefined;
        }

        return PROFUNDIDADE_MAXIMA;
    }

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

    /** Valor inicial de um campo de estrutura: inexistente em referências, uma lista em quantidades. */
    valorPadraoDoCampo(campo: CampoEstrutura): any {
        return this.valorPadraoCampo(campo, 0);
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
