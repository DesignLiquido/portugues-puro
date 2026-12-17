import { Itere } from "../declaracoes/controle-fluxo";
import { Declaracao } from "../declaracoes/declaracao";
import { Diga } from "../declaracoes/diga";
import { Processe } from "../declaracoes/processe";
import { DefinicaoRotina } from "../declaracoes/rotina";
import { Se } from "../declaracoes/se";
import { EntradaExternaInterface } from "../interfaces/entrada-externa-interface";

export interface ResultadoValidacaoFluxo {
    erros: string[];
    externas: EntradaExternaInterface[];
}

/**
 * Valida regras de rotinas decisoras (`para que se determine se`), coleta
 * referências externas (`DLL's`) e aplica opcionalmente o modo `--strict`
 * para restrições legadas de aninhamento dos binários originais.
 */
export class ValidadorControleFluxo {
    /**
     * Valida declarações de nível superior e extrai chamadas externas `Processe`.
     * @param declaracoes Declarações da AST.
     * @param modoEstrito Quando `true`, rejeita `Se` aninhado e `Itere` dentro de `Se` (Erros #131/#133).
     */
    validar(declaracoes: Declaracao[], modoEstrito = false): ResultadoValidacaoFluxo {
        const erros: string[] = [];
        const externas: EntradaExternaInterface[] = [];
        const chavesExternas = new Set<string>();

        const registrarExterna = (decl: Processe): void => {
            if (!decl.biblioteca || !decl.funcao) return;
            const chave = `${decl.biblioteca.toLowerCase()}::${decl.funcao}::${decl.argumentos.length}`;
            if (chavesExternas.has(chave)) return;
            chavesExternas.add(chave);
            externas.push({
                biblioteca: decl.biblioteca,
                funcao: decl.funcao,
                aridade: decl.argumentos.length,
                linha: decl.linha
            });
        };

        const percorrerBloco = (bloco: Declaracao[], emCondicional: boolean, rotina?: DefinicaoRotina): void => {
            for (const decl of bloco) {
                if (decl instanceof Processe) {
                    registrarExterna(decl);
                }

                if (rotina?.tipoRotina === 'decisora' && decl instanceof Diga) {
                    if (typeof decl.valor !== 'boolean') {
                        erros.push(`Funções booleanas devem retornar apenas 'sim' ou 'não' (linha ${decl.linha}).`);
                    }
                }

                if (decl instanceof Se) {
                    if (modoEstrito && emCondicional) {
                        erros.push(`O aninhamento de condicionais não é permitido no modo estrito (linha ${decl.linha}).`);
                    }
                    percorrerBloco(decl.corpo, true, rotina);
                } else if (decl instanceof Itere) {
                    if (modoEstrito && emCondicional) {
                        erros.push(`Loops não são permitidos em expressões condicionais no modo estrito (linha ${decl.linha}).`);
                    }
                }
            }
        };

        for (const decl of declaracoes) {
            if (decl instanceof DefinicaoRotina) {
                if (decl.tipoRotina === 'decisora') {
                    for (const cab of decl.cabecalhos) {
                        const temNao = cab.unidades.some(u => u.tipo === 'palavra' && u.lexema.toLowerCase() === 'não');
                        if (temNao) {
                            erros.push(`É proibido utilizar o identificador 'não' em cabeçalhos de funções booleanas ('${cab.texto}').`);
                        }
                    }
                }
                percorrerBloco(decl.corpo, false, decl);
            } else {
                percorrerBloco([decl], false);
            }
        }

        return { erros, externas };
    }
}
