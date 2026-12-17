import { CampoEstrutura } from "./campo-estrutura";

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
