import { InformacaoTipoInterface } from "./informacao-tipo-interface";
import { VariavelGlobalResolvidaInterface } from "./variavel-global-resolvida-interface";

export interface ResultadoPrePassagem {
    tipos: Map<string, InformacaoTipoInterface>;
    globais: Map<string, VariavelGlobalResolvidaInterface>;
    erros: string[];
}
