<?php
declare(strict_types=1);

function format_chat(array $row, int $viewerId): array
{
    $startsAt = new DateTimeImmutable((string) $row['starts_at']);
    $chatAt = $startsAt->modify('-2 hours');

    $chat = [
        'id' => (int) $row['id'],
        'sport' => (string) $row['sport'],
        'name' => sport_name((string) $row['sport']),
        'desc' => (string) ($row['description'] ?? ''),
        'total' => (int) $row['total'],
        'members' => (int) ($row['members'] ?? 0),
        'startsAt' => $startsAt->format('c'),
        'chatAt' => $chatAt->format('c'),
        'date' => $startsAt->format('Y-m-d'),
        'dateLabel' => group_date_label($startsAt),
        'creator' => (string) ($row['creator'] ?? ''),
    ];

    if (array_key_exists('last_body', $row) && $row['last_body'] !== null) {
        $chat['lastMessage'] = [
            'from' => (string) ($row['last_from'] ?? ''),
            'own' => (int) ($row['last_user_id'] ?? 0) === $viewerId,
            'text' => (string) $row['last_body'],
            'at' => (new DateTimeImmutable((string) $row['last_at']))->format('c'),
        ];
    }

    return $chat;
}

function format_message(array $row, int $viewerId): array
{
    return [
        'id' => (int) $row['id'],
        'from' => (string) $row['username'],
        'own' => (int) $row['user_id'] === $viewerId,
        'text' => (string) $row['body'],
        'at' => (new DateTimeImmutable((string) $row['created_at']))->format('c'),
    ];
}

function fetch_chats(int $viewerId, bool $archive = false): array
{
    $where = $archive
        ? 'g.starts_at < NOW() - INTERVAL 1 DAY'
        : 'g.starts_at >= NOW() - INTERVAL 1 DAY';
    $order = $archive ? 'DESC' : 'ASC';

    $sql = 'SELECT g.*, u.username AS creator,
                (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id) AS members,
                (SELECT ms.body FROM messages ms WHERE ms.group_id = g.id ORDER BY ms.created_at DESC, ms.id DESC LIMIT 1) AS last_body,
                (SELECT ms.created_at FROM messages ms WHERE ms.group_id = g.id ORDER BY ms.created_at DESC, ms.id DESC LIMIT 1) AS last_at,
                (SELECT ms.user_id FROM messages ms WHERE ms.group_id = g.id ORDER BY ms.created_at DESC, ms.id DESC LIMIT 1) AS last_user_id,
                (SELECT u2.username FROM messages ms JOIN users u2 ON u2.id = ms.user_id WHERE ms.group_id = g.id ORDER BY ms.created_at DESC, ms.id DESC LIMIT 1) AS last_from
            FROM sport_groups g
            JOIN users u ON u.id = g.user_id
            JOIN members my ON my.group_id = g.id AND my.user_id = :uid
            WHERE ' . $where . '
            ORDER BY g.starts_at ' . $order;

    $stmt = db()->prepare($sql);
    $stmt->execute([':uid' => $viewerId]);

    return array_map(
        static fn (array $row): array => format_chat($row, $viewerId),
        $stmt->fetchAll()
    );
}

function fetch_chat_detail(int $groupId, int $viewerId): ?array
{
    $sql = 'SELECT g.*, u.username AS creator,
                (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id) AS members
            FROM sport_groups g
            JOIN users u ON u.id = g.user_id
            JOIN members my ON my.group_id = g.id AND my.user_id = :uid
            WHERE g.id = :id';

    $stmt = db()->prepare($sql);
    $stmt->execute([':uid' => $viewerId, ':id' => $groupId]);
    $row = $stmt->fetch();

    if (!$row) {
        return null;
    }

    $chat = format_chat($row, $viewerId);

    $stmt = db()->prepare(
        'SELECT u.id, u.username
         FROM members m
         JOIN users u ON u.id = m.user_id
         WHERE m.group_id = :id
         ORDER BY (u.id = :creator) DESC, u.username ASC'
    );
    $stmt->execute([':id' => $groupId, ':creator' => (int) $row['user_id']]);

    $chat['participants'] = array_map(
        static fn (array $member): array => [
            'id' => (int) $member['id'],
            'name' => (string) $member['username'],
            'creator' => (int) $member['id'] === (int) $row['user_id'],
            'me' => (int) $member['id'] === $viewerId,
        ],
        $stmt->fetchAll()
    );

    $stmt = db()->prepare(
        'SELECT ms.*, u.username
         FROM messages ms
         JOIN users u ON u.id = ms.user_id
         WHERE ms.group_id = :id
         ORDER BY ms.created_at ASC, ms.id ASC'
    );
    $stmt->execute([':id' => $groupId]);

    $chat['messages'] = array_map(
        static fn (array $message): array => format_message($message, $viewerId),
        $stmt->fetchAll()
    );

    if (count($chat['messages']) > 0) {
        $chat['lastMessage'] = $chat['messages'][count($chat['messages']) - 1];
    }

    return $chat;
}

function fetch_new_messages(int $groupId, int $viewerId, int $afterId): ?array
{
    $stmt = db()->prepare('SELECT 1 FROM members WHERE group_id = ? AND user_id = ?');
    $stmt->execute([$groupId, $viewerId]);
    if (!$stmt->fetchColumn()) {
        return null;
    }

    $stmt = db()->prepare(
        'SELECT ms.*, u.username
         FROM messages ms
         JOIN users u ON u.id = ms.user_id
         WHERE ms.group_id = ? AND ms.id > ?
         ORDER BY ms.id ASC
         LIMIT 100'
    );
    $stmt->execute([$groupId, $afterId]);

    return array_map(
        static fn (array $row): array => format_message($row, $viewerId),
        $stmt->fetchAll()
    );
}
