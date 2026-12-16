import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Substitui, em um texto, todas as ocorrências de um trecho por outro, como na biblioteca original:
 *
 * - "Substitua "," na string por ";"."
 * - "Substitua "," por ";" na string."
 * - "Substitua em a string "," por ";"."
 * - "Substitua "," na string usando ";"."
 * - "Substitua o caractere de espaço com o underline no nome base da fonte."
 *
 * Como nas comparações entre textos, maiúsculas e minúsculas não são diferenciadas ao procurar o trecho.
 */
export class Substitua extends Declaracao {
    texto: ReferenciaContexto | AcessoPossessivo;
    trecho: Construto;
    novo: Construto;

    constructor(linha: number, texto: ReferenciaContexto | AcessoPossessivo, trecho: Construto, novo: Construto) {
        super(linha);
        this.texto = texto;
        this.trecho = trecho;
        this.novo = novo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoSubstitua(this);
    }
}
