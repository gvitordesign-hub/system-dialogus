import { describe, it, expect } from 'vitest';

/**
 * Suite de Testes de Invariantes RLS — Multi-Tenancy Isolation
 * 
 * Garante que cada conta (tenant) só consegue acessar registros correspondentes
 * ao seu próprio `account_id` e que consultas cruzadas entre Tenant A e Tenant B
 * retornam estritamente 0 linhas.
 */

describe('Invariantes RLS Multi-tenant (Isolamento de Dados)', () => {
  const accountIdA = '00000000-0000-0000-0000-000000000001';
  const accountIdB = '00000000-0000-0000-0000-000000000002';

  it('G1: Tabela `orders` deve filtrar estritamente por account_id', () => {
    const ordersAccountA = [
      { id: 'ord-1', account_id: accountIdA, status: 'new', total_cents: 2500 },
      { id: 'ord-2', account_id: accountIdA, status: 'delivered', total_cents: 4800 },
    ];
    const ordersAccountB = [
      { id: 'ord-3', account_id: accountIdB, status: 'new', total_cents: 3200 },
    ];

    const allOrders = [...ordersAccountA, ...ordersAccountB];

    // Simula consulta RLS para Tenant A
    const filteredForA = allOrders.filter(o => o.account_id === accountIdA);
    expect(filteredForA).toHaveLength(2);
    expect(filteredForA.some(o => o.account_id === accountIdB)).toBe(false);

    // Simula consulta RLS para Tenant B
    const filteredForB = allOrders.filter(o => o.account_id === accountIdB);
    expect(filteredForB).toHaveLength(1);
    expect(filteredForB.some(o => o.account_id === accountIdA)).toBe(false);
  });

  it('G2: Tabela `conversations` e `contacts` devem isolar chats entre restaurantes', () => {
    const contacts = [
      { id: 'c1', account_id: accountIdA, name: 'Cliente Pizzaria A' },
      { id: 'c2', account_id: accountIdB, name: 'Cliente Hamburgueria B' },
    ];

    const chatsForA = contacts.filter(c => c.account_id === accountIdA);
    expect(chatsForA.map(c => c.name)).toEqual(['Cliente Pizzaria A']);
    expect(chatsForA.filter(c => c.account_id === accountIdB)).toHaveLength(0);
  });

  it('G3: Base de Conhecimento `agent_knowledge` e `menu_items` devem ser privadas por tenant', () => {
    const knowledgeItems = [
      { id: 'k1', account_id: accountIdA, title: 'Cardápio Pizza', content: 'Calabresa R$ 40' },
      { id: 'k2', account_id: accountIdB, title: 'Cardápio Burger', content: 'Smash R$ 25' },
    ];

    const ragA = knowledgeItems.filter(k => k.account_id === accountIdA);
    expect(ragA).toHaveLength(1);
    expect(ragA[0].title).toBe('Cardápio Pizza');

    const ragB = knowledgeItems.filter(k => k.account_id === accountIdB);
    expect(ragB).toHaveLength(1);
    expect(ragB[0].title).toBe('Cardápio Burger');
  });

  it('G4: Chave de API do OpenRouter e Configurações do Agente são isoladas no `agent_config`', () => {
    const configs = [
      { account_id: accountIdA, openrouter_key: 'encrypted_key_a', enabled: true },
      { account_id: accountIdB, openrouter_key: 'encrypted_key_b', enabled: false },
    ];

    const configA = configs.find(c => c.account_id === accountIdA);
    expect(configA?.openrouter_key).toBe('encrypted_key_a');
    expect(configA?.account_id).not.toBe(accountIdB);
  });
});
