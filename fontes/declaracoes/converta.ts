import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { Construto } from "../construtos/construto";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/**
 * Converte um valor para o tipo do alvo: "Converta o número para uma string.",
 * "Converta a string para o número.", "Converta a resposta para um sinalizador."
 *
 * - Para números: textos com dígitos, sinal e casas decimais ("-3", "2,5", "2.5"),
 *   ou hexadecimais ("$4D2"). Um texto em branco vale 0.
 * - Para textos: números como na saída de "Escreva"; sinalizadores como "sim" ou "não".
 * - Para sinalizadores: "s", "sim", "y" e "yes" (sem distinguir maiúsculas) ativam;
 *   qualquer outro texto desativa, como na biblioteca original.
 *
 * Outras conversões são feitas por rotinas: "Rotina para que se converta uma cor para um código da cor:".
 */
export class Converta extends Declaracao {
    origem: Construto;
    alvo: ReferenciaContexto | AcessoPossessivo;

    constructor(linha: number, origem: Construto, alvo: ReferenciaContexto | AcessoPossessivo) {
        super(linha);
        this.origem = origem;
        this.alvo = alvo;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoConverta(this);
    }
}
