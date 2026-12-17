import { Simbolo } from "../simbolo";
import { Conceito } from "./conceito";
import { ErroEmTempoDeExecucao } from "./erros/erro-em-tempo-de-execucao";
import { EscopoExecucao } from "../interfaces/escopo-execucao";
import { VariavelInterface } from "../interfaces/variavel-interface";

/**
 * A classe PilhaEscoposExecucao representa uma pilha de escopos de execução, onde cada escopo contém variáveis e conceitos definidos durante a execução do programa.
 * Ela fornece métodos para empilhar e desempilhar escopos, definir e obter variáveis, bem como obter conceitos em contexto.
 * A pilha é usada para gerenciar o contexto de execução do programa, permitindo que variáveis e conceitos sejam acessados de acordo com o escopo atual.
 * 
 * @property {EscopoExecucao[]} pilha - A pilha de escopos de execução.
 * 
 * @method empilhar(item: EscopoExecucao): void - Adiciona um novo escopo à pilha.
 * @method eVazio(): boolean - Verifica se a pilha está vazia.
 * @method elementos(): number - Retorna o número de elementos na pilha.
 * @method naPosicao(posicao: number): EscopoExecucao - Retorna o escopo na posição especificada.
 * @method topoDaPilha(): EscopoExecucao - Retorna o escopo no topo da pilha.
 * @method removerUltimo(): EscopoExecucao - Remove e retorna o último escopo da pilha.
 * @method definirVariavel(nomeVariavel: string, valor: any, subtipo?: string): void - Define uma variável no escopo atual.
 * @method atribuirVariavelEm(distancia: number, simbolo: any, valor: any): void - Atribui um valor a uma variável em um escopo ancestral.
 * @method atribuirVariavel(simbolo: Simbolo, valor: any): void - Atribui um valor a uma variável no escopo atual ou em escopos ancestrais.
 * @method obterEscopoPorTipo(tipo: string): EscopoExecucao | undefined - Obtém o primeiro escopo do tipo especificado na pilha.
 * @method obterVariavelEm(distancia: number, nome: string): VariavelInterface - Obtém uma variável em um escopo ancestral.
 * @method obterValorVariavel(simbolo: Simbolo): VariavelInterface - Obtém o valor de uma variável no escopo atual ou em escopos ancestrais.
 * @method obterVariavelPorNome(nome: string): VariavelInterface - Obtém uma variável pelo nome no escopo atual ou em escopos ancestrais.
 * @method obterTodasVariaveis(todasVariaveis: VariavelInterface[]): any[] - Obtém todas as variáveis definidas nos escopos da pilha.
 * @method obterConceitoEmContexto(nome: string): Conceito | undefined - Obtém um conceito pelo nome no contexto atual ou em escopos ancestrais.
 */
export class PilhaEscoposExecucao {
    pilha: EscopoExecucao[];

    constructor() {
        this.pilha = [];
    }

    empilhar(item: EscopoExecucao): void {
        this.pilha.push(item);
    }

    eVazio(): boolean {
        return this.pilha.length === 0;
    }

    elementos(): number {
        return this.pilha.length;
    }

    naPosicao(posicao: number): EscopoExecucao {
        return this.pilha[posicao];
    }

    topoDaPilha(): EscopoExecucao {
        if (this.eVazio()) throw new Error('Pilha vazia.');
        return this.pilha[this.pilha.length - 1];
    }

    removerUltimo(): EscopoExecucao {
        const ultimo = this.pilha.pop();
        if (!ultimo) throw new Error('Pilha vazia.');
        return ultimo;
    }

    private converterValor(tipo: string, valor: any) {
        switch (tipo) {
            case 'texto':
                return String(valor);
            case 'número':
                return Number(valor);
            case 'lógico':
                return Boolean(valor);
            default:
                return valor;
        }
    }

    private inferirTipoVariavel(variavel: string | number | Array<any> | boolean | null | undefined) {
        const tipo = typeof variavel;
        switch (tipo) {
            case 'string':
                return 'texto';
            case 'number':
                return 'número';
            case 'bigint':
                return 'longo';
            case 'boolean':
                return 'lógico';
            case 'undefined':
                return 'nulo';
            case 'object':
                if (Array.isArray(variavel)) return 'vetor';
                return 'dicionário';
            case 'function':
                return 'função';
            case 'symbol':
                return 'símbolo';
        }
    }

    definirVariavel(nomeVariavel: string, valor: any, subtipo?: string) {
        const variavel = this.pilha[this.pilha.length - 1].espacoVariaveis.valores[nomeVariavel];
        const tipo = variavel && variavel.hasOwnProperty('tipo') ? variavel.tipo : this.inferirTipoVariavel(valor);

        let elementoAlvo: VariavelInterface = {
            valor: this.converterValor(tipo, valor),
            tipo: tipo,
            subtipo: undefined,
            imutavel: false
        };

        if (subtipo !== undefined) {
            (elementoAlvo.subtipo as any) = subtipo;
        }

        this.pilha[this.pilha.length - 1].espacoVariaveis.valores[nomeVariavel] = elementoAlvo;
    }

    atribuirVariavelEm(distancia: number, simbolo: any, valor: any): void {
        const ambienteAncestral = this.pilha[this.pilha.length - distancia].espacoVariaveis;
        if (ambienteAncestral.valores[simbolo.lexema].imutavel) {
            throw new ErroEmTempoDeExecucao(simbolo, `Constante '${simbolo.lexema}' não pode receber novos valores.`);
        }
        ambienteAncestral.valores[simbolo.lexema] = {
            valor,
            tipo: this.inferirTipoVariavel(valor),
            imutavel: false
        };
    }

    atribuirVariavel(simbolo: Simbolo, valor: any) {
        for (let i = 1; i <= this.pilha.length; i++) {
            const ambiente = this.pilha[this.pilha.length - i].espacoVariaveis;
            if (ambiente.valores[simbolo.lexema] !== undefined) {
                const variavel = ambiente.valores[simbolo.lexema];
                if (variavel.imutavel) {
                    throw new ErroEmTempoDeExecucao(
                        simbolo,
                        `Constante '${simbolo.lexema}' não pode receber novos valores.`
                    );
                }
                const tipo = variavel && variavel.hasOwnProperty('tipo') ? variavel.tipo : this.inferirTipoVariavel(valor);

                const valorResolvido = this.converterValor(tipo, valor);
                ambiente.valores[simbolo.lexema] = {
                    valor: valorResolvido,
                    tipo,
                    imutavel: false
                };
                return;
            }
        }

        throw new ErroEmTempoDeExecucao(simbolo, "Variável não definida '" + simbolo.lexema + "'.");
    }

    obterEscopoPorTipo(tipo: string): EscopoExecucao | undefined {
        for (let i = 1; i <= this.pilha.length; i++) {
            const escopoAtual = this.pilha[this.pilha.length - i];
            if (escopoAtual.tipo === tipo) {
                return escopoAtual;
            }
        }

        return undefined;
    }

    obterVariavelEm(distancia: number, nome: string): VariavelInterface {
        const ambienteAncestral = this.pilha[this.pilha.length - distancia].espacoVariaveis;
        return ambienteAncestral.valores[nome];
    }

    obterValorVariavel(simbolo: Simbolo): VariavelInterface {
        for (let i = 1; i <= this.pilha.length; i++) {
            const ambiente = this.pilha[this.pilha.length - i].espacoVariaveis;
            if (ambiente.valores[simbolo.lexema] !== undefined) {
                return ambiente.valores[simbolo.lexema];
            }
        }

        throw new ErroEmTempoDeExecucao(simbolo, "Variável não definida: '" + simbolo.lexema + "'.");
    }

    obterVariavelPorNome(nome: string): VariavelInterface {
        for (let i = 1; i <= this.pilha.length; i++) {
            const ambiente = this.pilha[this.pilha.length - i].espacoVariaveis;
            if (ambiente.valores[nome] !== undefined) {
                return ambiente.valores[nome];
            }
        }

        throw new ErroEmTempoDeExecucao(
            new Simbolo('especial', nome, nome, -1),
            "Variável não definida: '" + nome + "'."
        );
    }

    /**
     * Método usado pelo depurador para obter todas as variáveis definidas.
     */
    obterTodasVariaveis(todasVariaveis: VariavelInterface[] = []): any[] {
        for (let i = 1; i <= this.pilha.length - 1; i++) {
            const valoresAmbiente = this.pilha[this.pilha.length - i].espacoVariaveis.valores;

            const vetorObjeto: VariavelInterface[] = Object.entries(valoresAmbiente).map((chaveEValor, indice) => ({
                nome: chaveEValor[0],
                valor: chaveEValor[1].valor,
                tipo: chaveEValor[1].tipo,
                imutavel: chaveEValor[1].imutavel
            }));
            todasVariaveis = todasVariaveis.concat(vetorObjeto);
        }

        return todasVariaveis;
    }

    /**
     * Procura um conceito pelo nome: primeiro no escopo atual, depois nos
     * escopos do programa principal. Escopos de outras rotinas em execução
     * não são consultados, então uma rotina não enxerga os conceitos de quem a chamou,
     * a não ser os que recebe como parâmetros.
     * @returns O conceito, ou `undefined` se ele ainda não existir.
     */
    obterConceitoEmContexto(nome: string): Conceito | undefined {
        for (let i = this.pilha.length - 1; i >= 0; i--) {
            const escopo = this.pilha[i];
            if (i < this.pilha.length - 1 && escopo.tipo === 'funcao') continue;
            if (escopo.contexto.hasOwnProperty(nome)) {
                return escopo.contexto[nome];
            }
        }

        return undefined;
    }
}
