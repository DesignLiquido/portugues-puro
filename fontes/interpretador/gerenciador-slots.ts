import { ReferenciaRotinaInterface } from "../interfaces/referencia-rotina-interface";
import { SlotMemoriaInterface } from "../interfaces/slot-memoria-interface";

/**
 * Gerencia slots de memória endereçáveis (`L-values`), ponteiros e referências
 * de rotina durante a execução do interpretador AST.
 */
export class GerenciadorSlots {
    private proximoEndereco = 1;
    private slotsPorEndereco: Map<number, SlotMemoriaInterface> = new Map();
    private rotinasPorEndereco: Map<number, ReferenciaRotinaInterface> = new Map();

    /**
     * Limpa todos os slots e referências de rotina alocados.
     */
    limpar(): void {
        this.proximoEndereco = 1;
        this.slotsPorEndereco.clear();
        this.rotinasPorEndereco.clear();
    }

    /**
     * Aloca um novo slot de memória com tipo e valor inicial.
     * @param tipo Nome do tipo do slot.
     * @param valor Valor inicial armazenado.
     * @param isolado Indica se o slot foi criado por isolamento (`Isole`).
     */
    alocar(tipo: string, valor: any, isolado = false): SlotMemoriaInterface {
        const endereco = this.proximoEndereco++;
        const slot: SlotMemoriaInterface = { endereco, tipo, valor, isolado };
        this.slotsPorEndereco.set(endereco, slot);
        return slot;
    }

    /**
     * Obtém o endereço lógico de um slot (`endereçamento`).
     * @param slot Slot de memória alvo.
     */
    enderecar(slot: SlotMemoriaInterface): number {
        return slot.endereco;
    }

    /**
     * Lê o valor do slot apontado por um endereço lógico (`conteúdo`).
     * @param endereco Endereço lógico armazenado em um ponteiro.
     */
    desreferenciar(endereco: number): SlotMemoriaInterface | undefined {
        return this.slotsPorEndereco.get(endereco);
    }

    /**
     * Atualiza o valor de um slot (ou do slot apontado por um endereço).
     * @param slotOuEndereco Slot direto ou endereço lógico.
     * @param novoValor Novo valor a armazenar.
     */
    escrever(slotOuEndereco: SlotMemoriaInterface | number, novoValor: any): void {
        const slot = typeof slotOuEndereco === 'number'
            ? this.slotsPorEndereco.get(slotOuEndereco)
            : slotOuEndereco;

        if (!slot) {
            throw new Error(`Endereço de memória inválido: ${slotOuEndereco}.`);
        }
        slot.valor = novoValor;
    }

    /**
     * Cria uma cópia isolada de um slot existente (`Isole <parâmetro>`),
     * desvinculando mutações locais do argumento original.
     * @param original Slot original recebido por referência.
     */
    isolarSlot(original: SlotMemoriaInterface): SlotMemoriaInterface {
        const valorCopiado = Array.isArray(original.valor)
            ? [...original.valor]
            : (original.valor && typeof original.valor === 'object' ? { ...original.valor } : original.valor);
        return this.alocar(original.tipo, valorCopiado, true);
    }

    /**
     * Registra uma referência de rotina (`Aponte para a rotina`) e retorna seu endereço lógico.
     * @param referencia Metadados da rotina apontada.
     */
    registrarReferenciaRotina(referencia: ReferenciaRotinaInterface): number {
        const endereco = this.proximoEndereco++;
        this.rotinasPorEndereco.set(endereco, referencia);
        return endereco;
    }

    /**
     * Resolve uma referência de rotina a partir de um endereço lógico (`Processe <ponteiro>`).
     * @param endereco Endereço lógico da referência de rotina.
     */
    resolverReferenciaRotina(endereco: number): ReferenciaRotinaInterface | undefined {
        return this.rotinasPorEndereco.get(endereco);
    }
}
