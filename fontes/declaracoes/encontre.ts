import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Encontra a posição de um trecho em um texto: "Encontre uma posição na string usando ",".",
 * "Encontre a posição do ponto em o nome do arquivo usando "." (regressivamente)."
 *
 * O alvo recebe a posição do primeiro caractere da primeira ocorrência (ou da última,
 * regressivamente), contada a partir de 1, como em "Insira". Se o trecho não estiver
 * no texto, o alvo recebe 0.
 */
export class Encontre extends Declaracao {
    alvo: ReferenciaContexto | AcessoPossessivo;
    texto: Construto;
    trecho: Construto;
    regressivamente: boolean;

    constructor(linha: number, alvo: ReferenciaContexto | AcessoPossessivo, texto: Construto, trecho: Construto, regressivamente: boolean) {
        super(linha);
        this.alvo = alvo;
        this.texto = texto;
        this.trecho = trecho;
        this.regressivamente = regressivamente;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoEncontre(this);
    }
}
