import { Declaracao } from "../declaracoes/declaracao";
import { Contexto } from "../interpretador/contexto";
import { EspacoVariaveis } from "../interpretador/espaco-variaveis";
import { TipoEscopoExecucao } from "../interpretador/escopo-execucao";

export interface EscopoExecucao {
    declaracoes: Declaracao[];
    declaracaoAtual: number;
    // TODO: Como estruturar o espaço de variáveis?
    espacoVariaveis: EspacoVariaveis;
    contexto: Contexto;
    finalizado: boolean;
    tipo: TipoEscopoExecucao;
    idChamada?: string;
    emLacoRepeticao: boolean;
}
