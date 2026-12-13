<?php
declare(strict_types=1);

function get_sports(): array
{
    static $sports = null;

    if ($sports === null) {
        $sports = [];
        $rows = db()->query('SELECT code, name FROM sports ORDER BY id')->fetchAll();
        foreach ($rows as $row) {
            $sports[(string) $row['code']] = (string) $row['name'];
        }
    }

    return $sports;
}

function sports_list(): array
{
    $list = [];
    foreach (get_sports() as $code => $name) {
        $list[] = ['code' => (string) $code, 'name' => $name];
    }

    return $list;
}

function sport_name(string $sport): string
{
    return get_sports()[$sport] ?? $sport;
}

function status_for(int $have, int $total): string
{
    if ($have >= $total) {
        return 'full';
    }
    if ($total - $have === 1) {
        return 'soon';
    }
    return 'open';
}

function format_group(array $row, ?int $viewerId): array
{
    $startsAt = new DateTimeImmutable((string) $row['starts_at']);
    $chatAt = $startsAt->modify('-2 hours');
    $have = (int) ($row['have'] ?? 0);
    $total = (int) $row['total'];

    $isPast = $startsAt <= new DateTimeImmutable('now');

    return [
        'id' => (int) $row['id'],
        'sport' => (string) $row['sport'],
        'name' => sport_name((string) $row['sport']),
        'time' => $startsAt->format('H:i'),
        'desc' => (string) ($row['description'] ?? ''),
        'have' => $have,
        'total' => $total,
        'status' => $isPast ? 'past' : status_for($have, $total),
        'chat' => $chatAt->format('H:i'),
        'startsAt' => $startsAt->format('c'),
        'chatAt' => $chatAt->format('c'),
        'date' => $startsAt->format('Y-m-d'),
        'dateLabel' => group_date_label($startsAt),
        'lat' => (float) $row['lat'],
        'lng' => (float) $row['lng'],
        'mine' => $viewerId !== null && (int) $row['user_id'] === $viewerId,
        'joined' => $viewerId !== null && !empty($row['joined']),
        'creator' => (string) ($row['creator'] ?? ''),
    ];
}

function fetch_groups(?int $viewerId, string $scope = 'map', ?int $limit = null): array
{
    $pdo = db();
    $params = [];
    $join = '';
    $where = [];
    $order = 'g.starts_at ASC';

    if ($scope === 'profile_marks') {
        $where[] = 'g.user_id = :scope_uid';
        $params[':scope_uid'] = $viewerId;
        $order = 'g.created_at DESC';
    } elseif ($scope === 'profile_joined') {
        $join = 'JOIN members my ON my.group_id = g.id AND my.user_id = :join_uid';
        $params[':join_uid'] = $viewerId;
        $where[] = 'g.user_id <> :join_uid2';
        $params[':join_uid2'] = $viewerId;
        $order = 'g.starts_at DESC';
    } elseif ($scope === 'home') {
        $where[] = 'g.starts_at >= NOW()';
        $order = 'g.starts_at ASC';
    } else {
        $where[] = 'g.starts_at >= NOW()';
    }

    if ($viewerId !== null) {
        $joinedSql = 'EXISTS(SELECT 1 FROM members mj WHERE mj.group_id = g.id AND mj.user_id = :viewer_uid)';
        $params[':viewer_uid'] = $viewerId;
    } else {
        $joinedSql = '0';
    }

    $sql = 'SELECT g.*, u.username AS creator,
                (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id) AS have,
                ' . $joinedSql . ' AS joined
            FROM sport_groups g
            JOIN users u ON u.id = g.user_id
            ' . $join . '
            WHERE ' . implode(' AND ', $where) . '
            ORDER BY ' . $order;

    if ($limit !== null) {
        $sql .= ' LIMIT ' . max(1, $limit);
    }

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    return array_map(
        static fn (array $row): array => format_group($row, $viewerId),
        $stmt->fetchAll()
    );
}

function fetch_group_by_id(int $groupId, ?int $viewerId): ?array
{
    $pdo = db();
    $params = [':id' => $groupId];

    if ($viewerId !== null) {
        $joinedSql = 'EXISTS(SELECT 1 FROM members mj WHERE mj.group_id = g.id AND mj.user_id = :viewer_uid)';
        $params[':viewer_uid'] = $viewerId;
    } else {
        $joinedSql = '0';
    }

    $sql = 'SELECT g.*, u.username AS creator,
                (SELECT COUNT(*) FROM members m WHERE m.group_id = g.id) AS have,
                ' . $joinedSql . ' AS joined
            FROM sport_groups g
            JOIN users u ON u.id = g.user_id
            WHERE g.id = :id';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();

    return $row ? format_group($row, $viewerId) : null;
}
