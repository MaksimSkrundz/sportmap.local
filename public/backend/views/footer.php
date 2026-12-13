<?php
declare(strict_types=1);

$showFooter = $showFooter ?? true;
$scripts = $scripts ?? [];
?>
    <?php if ($showFooter): ?>
        <footer class="footer">
            <span class="footer__name">Найди партнёра · Гродно</span>
            <span class="footer__note">Учебный проект</span>
        </footer>
    <?php endif; ?>
</div>

<?php require __DIR__ . '/auth-dialog.php'; ?>

<script src="<?= asset('front/js/toast.js') ?>"></script>
<script src="<?= asset('front/js/nav.js') ?>"></script>
<?php foreach ($scripts as $script): ?>
    <script src="<?= e(asset_url($script)) ?>"></script>
<?php endforeach; ?>
<script src="<?= asset('front/js/auth-dialog.js') ?>"></script>
</body>
</html>
