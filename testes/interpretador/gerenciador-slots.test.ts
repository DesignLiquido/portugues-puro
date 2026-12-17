import { GerenciadorSlots } from "../../fontes/interpretador/gerenciador-slots";

describe('GerenciadorSlots (L-values, ponteiros e Isole)', () => {
    let gerenciador: GerenciadorSlots;

    beforeEach(() => {
        gerenciador = new GerenciadorSlots();
    });

    it('permite compartilhamento por referência e isolamento com isolarSlot', () => {
        const original = gerenciador.alocar('número', 10);
        const alias = original;
        gerenciador.escrever(alias, 20);
        expect(original.valor).toBe(20);

        const isolado = gerenciador.isolarSlot(original);
        gerenciador.escrever(isolado, 99);
        expect(isolado.isolado).toBe(true);
        expect(isolado.valor).toBe(99);
        expect(original.valor).toBe(20);
    });

    it('suporta endereçamento e desreferenciamento (conteúdo)', () => {
        const alvo = gerenciador.alocar('número', 42);
        const ptr = gerenciador.alocar('ponteiro', gerenciador.enderecar(alvo));

        const slotApontado = gerenciador.desreferenciar(ptr.valor);
        expect(slotApontado).toBe(alvo);
        expect(slotApontado?.valor).toBe(42);

        gerenciador.escrever(ptr.valor, 100);
        expect(alvo.valor).toBe(100);
    });

    it('registra e resolve referências de rotina para Processe indireto', () => {
        const endereco = gerenciador.registrarReferenciaRotina({
            rotinaId: 'rotina_1',
            cabecalhoTexto: 'Rotina para que se desenhe uma caixa:'
        });

        const resolvida = gerenciador.resolverReferenciaRotina(endereco);
        expect(resolvida).toEqual({
            rotinaId: 'rotina_1',
            cabecalhoTexto: 'Rotina para que se desenhe uma caixa:'
        });
    });
});
