/**
 * 🔔 Notification Agent — Admin ↔ Estudiante
 */

import prisma from '@/lib/db';

/**
 * Obtener conteo de mensajes no leídos
 */
export async function getUnreadCount(userId, userRole) {
    const conversations = await prisma.conversation.findMany({
        where: userRole === 'admin'
            ? { adminId: userId }
            : { studentId: userId },
        select: { id: true },
    });

    const conversationIds = conversations.map(c => c.id);
    if (conversationIds.length === 0) return { total: 0, byConversation: [] };

    const unreadMessages = await prisma.directMessage.groupBy({
        by: ['conversationId'],
        where: {
            conversationId: { in: conversationIds },
            senderId: { not: userId },
            isRead: false,
        },
        _count: { id: true },
    });

    return {
        total: unreadMessages.reduce((sum, g) => sum + g._count.id, 0),
        byConversation: unreadMessages.map(g => ({
            conversationId: g.conversationId,
            count: g._count.id,
        })),
    };
}
